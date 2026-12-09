import "server-only";
import { NextRequest, NextResponse } from "next/server";
import clientPromise from "@/lib/db/mongodb";
import { Logger, LogContext } from "@/lib/logging/logger";
import { getClientIp } from "@/lib/utils/client";
import { verifyRecaptcha } from "@/lib/recaptcha/verify";
import { checkFormRateLimit } from "@/lib/inbox/formRateLimit";
import { submitToInbox } from "@/lib/inbox/signedFetch";
import { inboxFailureLog } from "@/lib/inbox/inboxError";
import {
  SPEAKING_FORM_TYPE,
  SPEAKING_INBOX_PRIORITY,
  SPEAKING_RECAPTCHA_ACTION,
  SPEAKING_REPLY_PROMISE,
  cleanText,
  validateSpeakingRequest,
  type SpeakingFieldErrors,
  type SpeakingRequestBody,
} from "@/lib/forms/speakingRequest";

/**
 * POST handler for /api/forms/speaking: a show, podcast or event inviting BAM.
 *
 * Same path as the hire / partner / intake forms (handleIntakeSubmission,
 * handleSurveySubmission): reCAPTCHA v3, the shared form rate limit, validation, then
 * the HMAC-signed POST to the WitUS Inbox (the system of record, so a failed POST is a
 * 502 the visitor sees), then an audit row in `form_submissions` (which the rate
 * limiter counts). No mailer of its own: the Inbox does the notifying.
 */

export interface SpeakingRouteResponse {
  success: boolean;
  message: string;
  errors?: SpeakingFieldErrors;
}

interface AuditRecord {
  formType: "speaking";
  inboxId?: string;
  inboxStatus: "ok" | "error";
  inboxError?: string;
  payload: Record<string, unknown>;
  submittedAt: Date;
  ipAddress: string;
  userAgent: string;
  recaptchaScore?: number;
}

// The same cleaning validation measured, so what passed validation is what gets sent.
const sanitize = cleanText;

export async function handleSpeakingRequest(
  request: NextRequest
): Promise<NextResponse<SpeakingRouteResponse>> {
  const ipAddress = getClientIp(request);
  const userAgent = request.headers.get("user-agent") || "unknown";

  let body: SpeakingRequestBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("not an object");
    }
    body = parsed as SpeakingRequestBody;
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid request format." },
      { status: 400 }
    );
  }

  const recaptcha = await verifyRecaptcha(
    typeof body.recaptchaToken === "string" ? body.recaptchaToken : undefined,
    SPEAKING_RECAPTCHA_ACTION
  );
  if (!recaptcha.ok) {
    // No `request` in any log here: the logger would add the visitor's IP address and user
    // agent (shared rule: log identifiers such as form_type, never personal data).
    await Logger.warning(LogContext.SYSTEM, "speaking form: reCAPTCHA rejected", {
      metadata: { formType: SPEAKING_FORM_TYPE, reason: recaptcha.reason, score: recaptcha.score },
    });
    return NextResponse.json(
      { success: false, message: "Could not verify the request. Please reload and try again." },
      { status: 400 }
    );
  }

  // After reCAPTCHA (a valid token is not a spend limit) and before the Inbox POST and the
  // notifications an accepted submission triggers.
  // The same normalized address the audit row stores as payload.email, so the per-email
  // limit counts this sender's earlier rows.
  const rateLimit = await checkFormRateLimit(ipAddress, sanitize(body.email).toLowerCase());
  if (rateLimit.isLimited) {
    await Logger.warning(LogContext.SYSTEM, "speaking form: rate limited", {
      metadata: {
        formType: SPEAKING_FORM_TYPE,
        reason: rateLimit.reason,
        nextAllowedTime: rateLimit.nextAllowedTime,
      },
    });
    return NextResponse.json(
      {
        success: false,
        // No promised wait: the limit that tripped may be the hourly one or a daily one.
        message:
          "Too many requests from here for now. Please try again later, or email contact@brandanthonymcdonald.com.",
      },
      { status: 429 }
    );
  }

  const validation = validateSpeakingRequest(body);
  if (!validation.ok) {
    return NextResponse.json(
      {
        success: false,
        message: "Please fix the highlighted fields and try again.",
        errors: validation.errors,
      },
      { status: 400 }
    );
  }

  const submittedAt = new Date();
  const payload = {
    name: sanitize(body.name),
    email: sanitize(body.email).toLowerCase(),
    organization: sanitize(body.organization),
    request_type: sanitize(body.requestType),
    topic: sanitize(body.topic),
    format_and_length: sanitize(body.formatAndLength),
    dates: sanitize(body.dates),
    setting: sanitize(body.setting),
    location: sanitize(body.location),
    audience_size: sanitize(body.audienceSize),
    recording: sanitize(body.recording),
    budget: sanitize(body.budget),
    budget_details: sanitize(body.budgetDetails),
    link: sanitize(body.link),
    message: sanitize(body.message),
    consent_to_contact: true,
    consent_at: submittedAt.toISOString(),
    utm_source: sanitize(body.utm_source),
    utm_campaign: sanitize(body.utm_campaign),
  };

  const audit: AuditRecord = {
    formType: "speaking",
    inboxStatus: "ok",
    payload,
    submittedAt,
    ipAddress,
    userAgent,
    recaptchaScore: recaptcha.score,
  };

  try {
    const inboxResult = await submitToInbox({
      form_type: SPEAKING_FORM_TYPE,
      submitter_email: payload.email,
      submitter_name: payload.name,
      // High, so the Inbox texts BAM about every invitation (BAM, 2026-12-08).
      priority: SPEAKING_INBOX_PRIORITY,
      payload,
    });
    audit.inboxId = inboxResult.id;
  } catch (error) {
    audit.inboxStatus = "error";
    audit.inboxError = error instanceof Error ? error.message : String(error);
    // The form type and the Inbox's HTTP status only, never the thrown message.
    await Logger.error(LogContext.SYSTEM, "speaking form: Inbox dispatch failed", {
      metadata: inboxFailureLog(SPEAKING_FORM_TYPE, error),
    });
  }

  try {
    const client = await clientPromise;
    const db = client.db("bam_portfolio");
    await db.collection("form_submissions").insertOne(audit);
  } catch (error) {
    // The error name only: a driver error message can echo the document.
    await Logger.error(LogContext.SYSTEM, "speaking form: audit-log write failed", {
      metadata: { formType: SPEAKING_FORM_TYPE, error: error instanceof Error ? error.name : "UnknownError" },
    });
  }

  if (audit.inboxStatus === "error") {
    return NextResponse.json(
      {
        success: false,
        message:
          "Something went wrong sending your request. Please try again, or email contact@brandanthonymcdonald.com.",
      },
      { status: 502 }
    );
  }

  // Log the Inbox id and form type only: no email, name or message text, and no `request`,
  // so no IP address or user agent (shared DX rule).
  await Logger.info(LogContext.SYSTEM, "speaking form: submission accepted", {
    metadata: { inboxId: audit.inboxId, formType: SPEAKING_FORM_TYPE },
  });

  return NextResponse.json({
    success: true,
    message: `Thanks, your request is in. I respond personally ${SPEAKING_REPLY_PROMISE}.`,
  });
}
