import "server-only";
import { Logger, LogContext } from "@/lib/logging/logger";
import { submitToInbox, type InboxSubmission } from "@/lib/inbox/signedFetch";
import { inboxFailureLog } from "@/lib/inbox/inboxError";

/**
 * Non-blocking Inbox dispatch for forms whose system of record is MongoDB
 * (contact, education, guest-speaker, client-gallery approvals and comments). A failure is
 * logged and swallowed: the caller's success path is unaffected, the visitor still sees
 * success, and the submission is already persisted in MongoDB.
 *
 * Contrast `handleIntakeSubmission`, which is blocking: the Inbox is the system
 * of record for the hire/partner intake forms, so it returns 502 on failure.
 *
 * Takes no `request`: the failure log carries the form type and the Inbox's HTTP status
 * only, never the visitor's IP address, user agent, email or the Inbox's response body.
 */
export async function notifyInbox(submission: InboxSubmission): Promise<void> {
  try {
    await submitToInbox(submission);
  } catch (error) {
    await Logger.error(LogContext.SYSTEM, `Inbox dispatch failed (${submission.form_type})`, {
      metadata: inboxFailureLog(submission.form_type, error),
    });
  }
}
