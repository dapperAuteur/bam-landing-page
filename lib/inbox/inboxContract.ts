import { isInboxEmail } from "@/lib/forms/inboxFields";

/**
 * The WitUS Inbox's limits on a submission's top-level fields, copied from its ingest schema
 * (witus-inbox app/api/ingest/route.ts, read on origin/main 2026-12-09):
 *
 *   form_type:       z.string().min(1).max(120)
 *   submitter_email: z.string().email().max(255).optional()
 *   submitter_name:  z.string().min(1).max(255).optional()
 *
 * A missing name or email is fine. An empty name, or an empty or malformed email, fails the
 * schema, and the Inbox answers 400 to the WHOLE submission, so the mirror is lost. The case
 * that happened in Learn.WitUS on 2026-12-09: accounts with `name: ""` sent that empty string
 * as `submitter_name`. On this site the gallery routes send a gallery's `clientName`, which
 * can be empty, and the forms only guard their own fields.
 *
 * Pure and client-safe so it can be unit-tested; `submitToInbox` applies it to every
 * submission, so no route can send a shape the Inbox throws away.
 */

export const INBOX_FORM_TYPE_MAX = 120;
export const INBOX_EMAIL_MAX = 255;
export const INBOX_NAME_MAX = 255;

export interface InboxSubmission {
  form_type: string;
  submitter_email?: string;
  submitter_name?: string;
  priority?: "high" | "normal";
  payload: Record<string, unknown>;
}

/**
 * Shape a submission to the Inbox's limits. A blank or whitespace-only name is left out; a
 * long name is cut to the limit. An email the Inbox would refuse (empty, malformed, too long)
 * is left out of `submitter_email`; the forms that need it also carry it in `payload`, which
 * the Inbox does not validate. Nothing else changes.
 */
export function toInboxContract(submission: InboxSubmission): InboxSubmission {
  const shaped: InboxSubmission = {
    ...submission,
    form_type: submission.form_type.slice(0, INBOX_FORM_TYPE_MAX),
  };

  const name = typeof submission.submitter_name === "string" ? submission.submitter_name.trim() : "";
  if (name) shaped.submitter_name = name.slice(0, INBOX_NAME_MAX);
  else delete shaped.submitter_name;

  const email = typeof submission.submitter_email === "string" ? submission.submitter_email.trim() : "";
  if (email && email.length <= INBOX_EMAIL_MAX && isInboxEmail(email)) shaped.submitter_email = email;
  else delete shaped.submitter_email;

  return shaped;
}
