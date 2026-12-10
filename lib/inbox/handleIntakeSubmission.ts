import "server-only";
import { NextRequest, NextResponse } from "next/server";
import clientPromise from "@/lib/db/mongodb";
import { Logger, LogContext } from "@/lib/logging/logger";
import { getClientIp, isValidEmail } from "@/lib/utils/client";
import { cleanText, normalizeEmail } from "@/lib/forms/inboxFields";
import { verifyRecaptcha } from "@/lib/recaptcha/verify";
import { checkFormRateLimit } from "@/lib/inbox/formRateLimit";
import { submitToInbox } from "@/lib/inbox/signedFetch";
import { inboxFailureLog } from "@/lib/inbox/inboxError";

export type IntakeFormType = "hire" | "partner";

/** The fields the hire and partner forms post. Every value arrives as untrusted input. */
export interface IntakeFormBody {
  name?: unknown;
  email?: unknown;
  roleOrTitle?: unknown;
  company?: unknown;
  link?: unknown;
  message?: unknown;
  utm_source?: unknown;
  utm_campaign?: unknown;
  recaptchaToken?: unknown;
}

export interface IntakeRouteResponse {
  success: boolean;
  message: string;
  errors?: Record<string, string>;
}

const FIELD_LIMITS = {
  name: { min: 2, max: 120 },
  email: { max: 200 },
  roleOrTitle: { max: 160 },
  company: { max: 160 },
  link: { max: 500 },
  message: { min: 10, max: 4000 },
} as const;

/**
 * The values the server stores and sends to the Inbox: cleaned (trimmed, `<` and `>`
 * removed) and, for the email, lowercased. Built once, before the rate limit, so the
 * limiter, the validation, the audit row and the Inbox all see the same strings.
 */
// A type alias, not an interface, so it fits the Record<string, unknown> payload slots.
type IntakeFields = {
  name: string;
  email: string;
  role_or_title: string;
  company: string;
  link: string;
  message: string;
  source: string;
  campaign: string;
};

function cleanFields(body: IntakeFormBody): IntakeFields {
  return {
    name: cleanText(body.name),
    email: normalizeEmail(body.email),
    role_or_title: cleanText(body.roleOrTitle),
    company: cleanText(body.company),
    link: cleanText(body.link),
    message: cleanText(body.message),
    source: cleanText(body.utm_source),
    campaign: cleanText(body.utm_campaign),
  };
}

/**
 * Validate the cleaned values, not the raw text: a name typed as "<<<" is three characters
 * raw but empty once cleaned, and the Inbox refuses an empty `submitter_name`. Errors are
 * keyed by the form's field names so the page can show each one next to its field.
 */
function validate(fields: IntakeFields): {
  ok: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  if (fields.name.length < FIELD_LIMITS.name.min) errors.name = "Name is required (min 2 characters).";
  else if (fields.name.length > FIELD_LIMITS.name.max)
    errors.name = `Name cannot exceed ${FIELD_LIMITS.name.max} characters.`;

  if (!fields.email) errors.email = "Email is required.";
  else if (fields.email.length > FIELD_LIMITS.email.max) errors.email = "Email is too long.";
  // The Inbox's own email check, so nothing passes here and then fails there with a 502.
  else if (!isValidEmail(fields.email)) errors.email = "Please enter a valid email address.";

  if (fields.message.length < FIELD_LIMITS.message.min)
    errors.message = `Please provide at least ${FIELD_LIMITS.message.min} characters.`;
  else if (fields.message.length > FIELD_LIMITS.message.max)
    errors.message = `Message cannot exceed ${FIELD_LIMITS.message.max} characters.`;

  if (fields.role_or_title.length > FIELD_LIMITS.roleOrTitle.max) {
    errors.roleOrTitle = `Role/title cannot exceed ${FIELD_LIMITS.roleOrTitle.max} characters.`;
  }
  if (fields.company.length > FIELD_LIMITS.company.max) {
    errors.company = `Company cannot exceed ${FIELD_LIMITS.company.max} characters.`;
  }
  if (fields.link.length > FIELD_LIMITS.link.max) {
    errors.link = "Link is too long.";
  } else if (fields.link) {
    try {
      // Allow bare hostnames: add a protocol when there is none, then parse.
      const candidate = /^https?:\/\//i.test(fields.link) ? fields.link : `https://${fields.link}`;
      new URL(candidate);
    } catch {
      errors.link = "Please provide a valid URL.";
    }
  }

  return { ok: Object.keys(errors).length === 0, errors };
}

interface AuditRecord {
  formType: IntakeFormType;
  inboxId?: string;
  inboxStatus: "ok" | "error";
  inboxError?: string;
  payload: Record<string, unknown>;
  submittedAt: Date;
  ipAddress: string;
  userAgent: string;
  recaptchaScore?: number;
}

export async function handleIntakeSubmission(
  request: NextRequest,
  formType: IntakeFormType,
  recaptchaAction: string
): Promise<NextResponse<IntakeRouteResponse>> {
  const ipAddress = getClientIp(request);
  const userAgent = request.headers.get("user-agent") || "unknown";

  let body: IntakeFormBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("not an object");
    }
    body = parsed as IntakeFormBody;
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid request format." },
      { status: 400 }
    );
  }

  const recaptcha = await verifyRecaptcha(
    typeof body.recaptchaToken === "string" ? body.recaptchaToken : undefined,
    recaptchaAction
  );
  if (!recaptcha.ok) {
    // No `request` in any log here: the logger would add the visitor's IP address and user
    // agent (shared rule: log identifiers such as form_type, never personal data).
    await Logger.warning(LogContext.SYSTEM, `${formType} form: reCAPTCHA rejected`, {
      metadata: { formType, reason: recaptcha.reason, score: recaptcha.score },
    });
    return NextResponse.json(
      { success: false, message: "Could not verify the request. Please reload and try again." },
      { status: 400 }
    );
  }

  const fields = cleanFields(body);

  // After reCAPTCHA (a valid token is not a spend limit) and before the Inbox
  // POST + email fan-out that an accepted submission triggers. Counts the same
  // normalized address the audit row stores as payload.email, so the per-email
  // limit sees this sender's earlier rows.
  const rateLimit = await checkFormRateLimit(ipAddress, fields.email);
  if (rateLimit.isLimited) {
    await Logger.warning(LogContext.SYSTEM, `${formType} form: rate limited`, {
      metadata: { formType, reason: rateLimit.reason, nextAllowedTime: rateLimit.nextAllowedTime },
    });
    return NextResponse.json(
      { success: false, message: "Too many submissions. Please try again later." },
      { status: 429 }
    );
  }

  const validation = validate(fields);
  if (!validation.ok) {
    return NextResponse.json(
      {
        success: false,
        message: "Please fix the errors above and try again.",
        errors: validation.errors,
      },
      { status: 400 }
    );
  }

  // What passed validation is exactly what gets stored and sent.
  const audit: AuditRecord = {
    formType,
    inboxStatus: "ok",
    payload: fields,
    submittedAt: new Date(),
    ipAddress,
    userAgent,
    recaptchaScore: recaptcha.score,
  };

  try {
    const inboxResult = await submitToInbox({
      form_type: formType,
      submitter_email: fields.email,
      submitter_name: fields.name,
      priority: "normal",
      payload: fields,
    });
    audit.inboxId = inboxResult.id;
  } catch (error) {
    audit.inboxStatus = "error";
    audit.inboxError = error instanceof Error ? error.message : String(error);
    // The form type and the Inbox's HTTP status only, never the thrown message.
    await Logger.error(LogContext.SYSTEM, `${formType} form: Inbox dispatch failed`, {
      metadata: inboxFailureLog(formType, error),
    });
  }

  try {
    const client = await clientPromise;
    const db = client.db("bam_portfolio");
    await db.collection("form_submissions").insertOne(audit);
  } catch (error) {
    // The error name only: a driver error message can echo the document, which holds the
    // visitor's email and message.
    await Logger.error(LogContext.SYSTEM, `${formType} form: audit-log write failed`, {
      metadata: { formType, error: error instanceof Error ? error.name : "UnknownError" },
    });
  }

  if (audit.inboxStatus === "error") {
    return NextResponse.json(
      {
        success: false,
        message:
          "Something went wrong sending your message. Please try again, or email contact@brandanthonymcdonald.com directly.",
      },
      { status: 502 }
    );
  }

  // No personal data: no email, name or message, and no `request` (the logger would add the
  // visitor's IP address and user agent). The Inbox id finds the row in the Inbox and in
  // form_submissions when a request needs tracing.
  await Logger.info(LogContext.SYSTEM, `${formType} form: submission accepted`, {
    metadata: { inboxId: audit.inboxId, formType },
  });

  return NextResponse.json({
    success: true,
    message:
      "Thanks, your message is in. I respond personally within 24 hours during the work week.",
  });
}
