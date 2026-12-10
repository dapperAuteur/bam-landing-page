/**
 * The error `submitToInbox` throws, and the one log shape every form path uses when an
 * Inbox POST fails. Its own module (no server-only imports, no network) so route tests can
 * mock `signedFetch` and still use the real helper.
 */

/**
 * Why an Inbox POST failed, in words safe for a log line: the HTTP status when the Inbox
 * answered, otherwise the kind of failure. Never the response body or the payload, so a log
 * line built from it holds no visitor data (shared rule: log `form_type` and `http_status`,
 * never payloads or bodies).
 */
export type InboxFailureKind = "http" | "network" | "config";

export class InboxDispatchError extends Error {
  readonly kind: InboxFailureKind;
  /** The Inbox's HTTP status when `kind` is "http"; null otherwise. */
  readonly httpStatus: number | null;

  constructor(kind: InboxFailureKind, httpStatus: number | null = null) {
    super(
      kind === "http"
        ? `Inbox ingest failed: HTTP ${httpStatus}`
        : kind === "network"
          ? "Inbox ingest failed: network error"
          : "Missing Inbox env: INBOX_INGEST_URL, INBOX_INGEST_SECRET, INBOX_SOURCE_SLUG"
    );
    this.name = "InboxDispatchError";
    this.kind = kind;
    this.httpStatus = httpStatus;
  }
}

/**
 * The metadata every form path logs when an Inbox POST fails: the form type and the HTTP
 * status (or the failure kind when there was no response). Not the thrown message: before
 * 2026-12-09 that message carried the Inbox's response body.
 */
export function inboxFailureLog(
  formType: string,
  error: unknown
): { formType: string; httpStatus: number | null; failure: InboxFailureKind | "unknown" } {
  if (error instanceof InboxDispatchError) {
    return { formType, httpStatus: error.httpStatus, failure: error.kind };
  }
  return { formType, httpStatus: null, failure: "unknown" };
}
