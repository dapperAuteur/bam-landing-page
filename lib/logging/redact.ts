/**
 * Last-line guard for every server log this site writes to MongoDB (`system_logs` through
 * lib/logging/logger.ts and lib/logging/app-logger.ts).
 *
 * The shared rule (gemini/witus docs/shared-ui-ux-dx.md, "Logging / PII"): log only
 * non-sensitive identifiers such as `form_type`, `submission_id` and `http_status`; never
 * payloads, bodies, emails, phones or secrets. Call sites are written to that rule. This
 * module makes a slip harmless: it drops fields whose key names personal data, at any depth,
 * and masks anything shaped like an email address inside the strings that remain.
 *
 * Before 2026-12-09 the loggers also copied the visitor's IP address and user agent from
 * `request` into every row that passed it. They no longer read `request` at all.
 */

/** Keys never written to a log, compared without case, `_` or `-`. */
const PERSONAL_KEYS = new Set(
  [
    "email",
    "userEmail",
    "clientEmail",
    "submitterEmail",
    "name",
    "userName",
    "clientName",
    "submitterName",
    "fullName",
    "reviewer",
    "phone",
    "phoneNumber",
    "message",
    "projectDetails",
    "additionalQuestions",
    "feedback",
    "note",
    "notes",
    "comment",
    "ipAddress",
    "ip",
    "userAgent",
    "formData",
    "payload",
    "password",
    "passwordHash",
  ].map(normalizeKey)
);

function normalizeKey(key: string): string {
  return key.replace(/[_-]/g, "").toLowerCase();
}

export function isPersonalKey(key: string): boolean {
  return PERSONAL_KEYS.has(normalizeKey(key));
}

// Looser than the Inbox's check on purpose: an address the site would refuse, such as
// `sam@example.c`, is still masked. It needs a character before the `@` that can start an
// address, so a scoped package path in a stack trace (`node_modules/@sentry/nextjs`) is kept.
const EMAIL_SHAPE = /[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;

/** Replace anything shaped like an email address with "[email]". */
export function maskEmails(text: string): string {
  return text.replace(EMAIL_SHAPE, "[email]");
}

const MAX_DEPTH = 6;

function redactValue(value: unknown, depth: number): unknown {
  if (typeof value === "string") return maskEmails(value);
  if (value === null || typeof value !== "object") return value;
  if (depth >= MAX_DEPTH) return "[truncated]";
  if (value instanceof Date) return value;
  if (Array.isArray(value)) return value.map((item) => redactValue(item, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
    if (isPersonalKey(key)) continue;
    out[key] = redactValue(inner, depth + 1);
  }
  return out;
}

/** A copy of `metadata` with personal-data keys removed and email addresses masked. */
export function redactLogMetadata(
  metadata: Record<string, unknown> | undefined | null
): Record<string, unknown> {
  if (!metadata || typeof metadata !== "object") return {};
  return redactValue(metadata, 0) as Record<string, unknown>;
}
