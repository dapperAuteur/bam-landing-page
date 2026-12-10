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

export const SURVEY_FORM_TYPE = "client-intake";

export const PLATFORM_OPTIONS = [
  "web",
  "ios",
  "android",
  "desktop",
  "voice",
  "embedded",
  "other",
] as const;
export type Platform = (typeof PLATFORM_OPTIONS)[number];

export const BUDGET_OPTIONS = [
  "under_5k",
  "5k_15k",
  "15k_50k",
  "50k_150k",
  "150k_plus",
  "discuss",
] as const;
export type BudgetRange = (typeof BUDGET_OPTIONS)[number];

export const URGENCY_OPTIONS = ["exploring", "soon", "actively_recruiting"] as const;
export type Urgency = (typeof URGENCY_OPTIONS)[number];

export const NEXT_STEP_OPTIONS = ["call", "async", "either"] as const;
export type NextStep = (typeof NEXT_STEP_OPTIONS)[number];

/** The fields the /intake survey posts. Every value arrives as untrusted input. */
export interface SurveyFormBody {
  name?: unknown;
  email?: unknown;
  role?: unknown;
  company?: unknown;
  projectName?: unknown;
  oneLinePitch?: unknown;
  coreProblem?: unknown;
  users?: unknown;
  platforms?: unknown;
  mustHaves?: unknown;
  niceToHaves?: unknown;
  integrations?: unknown;
  targetDate?: unknown;
  budgetRange?: unknown;
  urgency?: unknown;
  decisionMakers?: unknown;
  nextStep?: unknown;
  referrer?: unknown;
  notes?: unknown;
  utm_source?: unknown;
  utm_campaign?: unknown;
  recaptchaToken?: unknown;
}

export interface SurveyRouteResponse {
  success: boolean;
  message: string;
  errors?: Record<string, string>;
}

const FIELD_LIMITS = {
  name: { min: 2, max: 120 },
  email: { max: 200 },
  role: { max: 160 },
  company: { max: 160 },
  projectName: { max: 200 },
  oneLinePitch: { min: 5, max: 240 },
  coreProblem: { min: 20, max: 500 },
  users: { max: 300 },
  mustHaves: { min: 10, max: 1000 },
  niceToHaves: { max: 1000 },
  integrations: { max: 1000 },
  targetDate: { max: 80 },
  decisionMakers: { max: 400 },
  referrer: { max: 200 },
  notes: { max: 2000 },
} as const;

function inEnum<T extends readonly string[]>(value: unknown, options: T): value is T[number] {
  return typeof value === "string" && (options as readonly string[]).includes(value);
}

/**
 * The values the server stores and sends to the Inbox: text cleaned (trimmed, `<` and `>`
 * removed), the email cleaned and lowercased, and the option fields kept only when they are
 * one of the listed options. Built once, before the rate limit, so the limiter, the
 * validation, the audit row and the Inbox all see the same strings. Same rules as the hire
 * and partner forms (lib/inbox/handleIntakeSubmission.ts).
 */
// A type alias, not an interface, so it fits the Record<string, unknown> payload slots.
type SurveyFields = {
  name: string;
  email: string;
  role: string;
  company: string;
  project_name: string;
  one_line_pitch: string;
  core_problem: string;
  users: string;
  platforms: Platform[];
  must_haves: string;
  nice_to_haves: string;
  integrations: string;
  target_date: string;
  budget_range: BudgetRange | "";
  urgency: Urgency | "";
  decision_makers: string;
  next_step: NextStep | "";
  referrer: string;
  notes: string;
  utm_source: string;
  utm_campaign: string;
};

function cleanFields(body: SurveyFormBody): SurveyFields {
  return {
    name: cleanText(body.name),
    email: normalizeEmail(body.email),
    role: cleanText(body.role),
    company: cleanText(body.company),
    project_name: cleanText(body.projectName),
    one_line_pitch: cleanText(body.oneLinePitch),
    core_problem: cleanText(body.coreProblem),
    users: cleanText(body.users),
    platforms: Array.isArray(body.platforms)
      ? body.platforms.filter((p): p is Platform => inEnum(p, PLATFORM_OPTIONS))
      : [],
    must_haves: cleanText(body.mustHaves),
    nice_to_haves: cleanText(body.niceToHaves),
    integrations: cleanText(body.integrations),
    target_date: cleanText(body.targetDate),
    budget_range: inEnum(body.budgetRange, BUDGET_OPTIONS) ? body.budgetRange : "",
    urgency: inEnum(body.urgency, URGENCY_OPTIONS) ? body.urgency : "",
    decision_makers: cleanText(body.decisionMakers),
    next_step: inEnum(body.nextStep, NEXT_STEP_OPTIONS) ? body.nextStep : "",
    referrer: cleanText(body.referrer),
    notes: cleanText(body.notes),
    utm_source: cleanText(body.utm_source),
    utm_campaign: cleanText(body.utm_campaign),
  };
}

/** True when an option field was sent but is not one of its options ("" and null mean unset). */
function badOption(value: unknown, options: readonly string[]): boolean {
  return value !== undefined && value !== null && value !== "" && !inEnum(value, options);
}

/**
 * Validate the cleaned values, not the raw text: a name typed as "<<<" is three characters
 * raw but empty once cleaned, and the Inbox refuses an empty `submitter_name`. The option
 * fields are checked against the raw body so an unknown value is an error, not silently
 * dropped. Errors are keyed by the form's field names so the page shows each next to its field.
 */
function validate(
  fields: SurveyFields,
  body: SurveyFormBody
): {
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

  if (fields.one_line_pitch.length < FIELD_LIMITS.oneLinePitch.min)
    errors.oneLinePitch = `Please give a one-sentence pitch (at least ${FIELD_LIMITS.oneLinePitch.min} characters).`;
  else if (fields.one_line_pitch.length > FIELD_LIMITS.oneLinePitch.max)
    errors.oneLinePitch = `Keep the pitch under ${FIELD_LIMITS.oneLinePitch.max} characters.`;

  if (fields.core_problem.length < FIELD_LIMITS.coreProblem.min)
    errors.coreProblem = `Please describe the problem (at least ${FIELD_LIMITS.coreProblem.min} characters).`;
  else if (fields.core_problem.length > FIELD_LIMITS.coreProblem.max)
    errors.coreProblem = `Keep the problem description under ${FIELD_LIMITS.coreProblem.max} characters.`;

  if (fields.must_haves.length < FIELD_LIMITS.mustHaves.min)
    errors.mustHaves = `Please list the top must-have features (at least ${FIELD_LIMITS.mustHaves.min} characters).`;
  else if (fields.must_haves.length > FIELD_LIMITS.mustHaves.max)
    errors.mustHaves = `Keep the must-haves under ${FIELD_LIMITS.mustHaves.max} characters.`;

  const optionalLimits: Array<[keyof typeof FIELD_LIMITS, string, string]> = [
    ["role", fields.role, "Role"],
    ["company", fields.company, "Company"],
    ["projectName", fields.project_name, "Project name"],
    ["users", fields.users, "Users description"],
    ["niceToHaves", fields.nice_to_haves, "Nice-to-haves"],
    ["integrations", fields.integrations, "Integrations"],
    ["targetDate", fields.target_date, "Target date"],
    ["decisionMakers", fields.decision_makers, "Decision-makers"],
    ["referrer", fields.referrer, "Referrer"],
    ["notes", fields.notes, "Notes"],
  ];
  for (const [key, value, label] of optionalLimits) {
    const limit = (FIELD_LIMITS as Record<string, { max: number }>)[key].max;
    if (value.length > limit) {
      errors[key] = `${label} cannot exceed ${limit} characters.`;
    }
  }

  if (Array.isArray(body.platforms)) {
    const invalid = body.platforms.find((p) => !inEnum(p, PLATFORM_OPTIONS));
    if (invalid !== undefined) errors.platforms = "Unknown platform value.";
  } else if (body.platforms !== undefined) {
    errors.platforms = "Platforms must be a list.";
  }

  if (badOption(body.budgetRange, BUDGET_OPTIONS)) errors.budgetRange = "Unknown budget option.";
  if (badOption(body.urgency, URGENCY_OPTIONS)) errors.urgency = "Unknown urgency option.";
  if (badOption(body.nextStep, NEXT_STEP_OPTIONS)) errors.nextStep = "Unknown next-step option.";

  return { ok: Object.keys(errors).length === 0, errors };
}

interface AuditRecord {
  formType: "intake";
  inboxId?: string;
  inboxStatus: "ok" | "error";
  inboxError?: string;
  payload: Record<string, unknown>;
  submittedAt: Date;
  ipAddress: string;
  userAgent: string;
  recaptchaScore?: number;
}

export async function handleSurveySubmission(
  request: NextRequest,
  recaptchaAction: string
): Promise<NextResponse<SurveyRouteResponse>> {
  const ipAddress = getClientIp(request);
  const userAgent = request.headers.get("user-agent") || "unknown";

  let body: SurveyFormBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("not an object");
    }
    body = parsed as SurveyFormBody;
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
    // No `request`: the logger would add the visitor's IP address and user agent.
    await Logger.warning(LogContext.SYSTEM, "intake form: reCAPTCHA rejected", {
      metadata: { formType: SURVEY_FORM_TYPE, reason: recaptcha.reason, score: recaptcha.score },
    });
    return NextResponse.json(
      { success: false, message: "Could not verify the request. Please reload and try again." },
      { status: 400 }
    );
  }

  const fields = cleanFields(body);

  // After reCAPTCHA (a valid token is not a spend limit) and before the Inbox
  // POST + email fan-out that an accepted submission triggers. Counts the same
  // normalized address the audit row stores as payload.email.
  const rateLimit = await checkFormRateLimit(ipAddress, fields.email);
  if (rateLimit.isLimited) {
    await Logger.warning(LogContext.SYSTEM, "intake form: rate limited", {
      metadata: {
        formType: SURVEY_FORM_TYPE,
        reason: rateLimit.reason,
        nextAllowedTime: rateLimit.nextAllowedTime,
      },
    });
    return NextResponse.json(
      { success: false, message: "Too many submissions. Please try again later." },
      { status: 429 }
    );
  }

  const validation = validate(fields, body);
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
    formType: "intake",
    inboxStatus: "ok",
    payload: fields,
    submittedAt: new Date(),
    ipAddress,
    userAgent,
    recaptchaScore: recaptcha.score,
  };

  try {
    const inboxResult = await submitToInbox({
      form_type: SURVEY_FORM_TYPE,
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
    await Logger.error(LogContext.SYSTEM, "intake form: Inbox dispatch failed", {
      metadata: inboxFailureLog(SURVEY_FORM_TYPE, error),
    });
  }

  try {
    const client = await clientPromise;
    const db = client.db("bam_portfolio");
    await db.collection("form_submissions").insertOne(audit);
  } catch (error) {
    // The error name only: a driver error message can echo the document, which holds the
    // visitor's email and answers.
    await Logger.error(LogContext.SYSTEM, "intake form: audit-log write failed", {
      metadata: { formType: SURVEY_FORM_TYPE, error: error instanceof Error ? error.name : "UnknownError" },
    });
  }

  if (audit.inboxStatus === "error") {
    return NextResponse.json(
      {
        success: false,
        message:
          "Something went wrong sending your intake. Please try again, or email contact@brandanthonymcdonald.com directly.",
      },
      { status: 502 }
    );
  }

  // No personal data: no email, name or answers, and no `request` (the logger would add the
  // visitor's IP address and user agent). The Inbox id finds the row when a request needs tracing.
  await Logger.info(LogContext.SYSTEM, "intake form: submission accepted", {
    metadata: { inboxId: audit.inboxId, formType: SURVEY_FORM_TYPE },
  });

  return NextResponse.json({
    success: true,
    message:
      "Thanks, your intake is in. I'll review and come back with a thoughtful first response within 24 hours during the work week.",
  });
}
