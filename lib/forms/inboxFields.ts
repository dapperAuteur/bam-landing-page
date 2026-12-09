/**
 * Field rules shared by every form that forwards to the WitUS Inbox (hire, partner, intake,
 * speaking). One module, so the forms cannot drift apart from each other or from the Inbox.
 *
 * Client-safe: no server-only imports and no zod, because the /speaking form imports it in
 * the browser.
 */

/**
 * A field's value exactly as the server sends it on: trimmed, with `<` and `>` removed, and
 * trimmed again. Anything that is not a string becomes "". Validate this value, not the raw
 * text, so a name typed as "<<" cannot pass a length check and then reach the Inbox empty
 * (the Inbox needs a non-empty `submitter_name`).
 */
export function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/[<>]/g, "").trim() : "";
}

/**
 * The email address as the server stores and sends it: cleaned, then lowercased. The rate
 * limiter must count this same string, because the audit row it counts stores this value.
 */
export function normalizeEmail(value: unknown): string {
  return cleanText(value).toLowerCase();
}

/**
 * The WitUS Inbox ingest schema (witus-inbox app/api/ingest/route.ts) checks
 * `submitter_email` with zod's `z.string().email()`, whose default pattern is
 * `z.regexes.email` (zod 4.3.6 in the Inbox's lockfile, checked 2026-12-08). A site form must
 * accept nothing the Inbox rejects: an address that passes here and fails there becomes a 502
 * and a lost request instead of "please enter a valid email" next to the field. Copied
 * rather than imported so the client bundle carries no zod. If the Inbox schema changes,
 * change this with it.
 */
export const INBOX_EMAIL_PATTERN =
  /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

/** True when the WitUS Inbox would accept this address. Pass the value you will send. */
export function isInboxEmail(email: string): boolean {
  return INBOX_EMAIL_PATTERN.test(email);
}
