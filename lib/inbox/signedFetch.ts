import "server-only";
import { createHmac } from "node:crypto";
import { InboxDispatchError } from "@/lib/inbox/inboxError";
import { toInboxContract, type InboxSubmission } from "@/lib/inbox/inboxContract";

export type { InboxSubmission };

export interface InboxResponse {
  ok: boolean;
  id?: string;
}

function signPayload(secret: string, rawBody: string) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  return { timestamp, signature };
}

export async function submitToInbox(
  submission: InboxSubmission
): Promise<InboxResponse> {
  const url = process.env.INBOX_INGEST_URL;
  const secret = process.env.INBOX_INGEST_SECRET;
  const source = process.env.INBOX_SOURCE_SLUG;

  if (!url || !secret || !source) {
    throw new InboxDispatchError("config");
  }

  // Shaped to the Inbox's schema here, once, so no caller can send an empty submitter_name
  // or a malformed submitter_email, either of which loses the whole submission to a 400.
  const body: InboxSubmission = toInboxContract({
    priority: "normal",
    ...submission,
  });
  const rawBody = JSON.stringify(body);
  const { timestamp, signature } = signPayload(secret, rawBody);

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Witus-Source": source,
        "X-Witus-Timestamp": timestamp,
        "X-Witus-Signature": signature,
      },
      body: rawBody,
      cache: "no-store",
    });
  } catch {
    throw new InboxDispatchError("network");
  }

  if (!res.ok) {
    // The status only. The body is not read into the error: whatever answered (the Inbox,
    // or a proxy in front of it) could echo the request, and the message reaches log lines
    // and the audit row.
    throw new InboxDispatchError("http", res.status);
  }

  return (await res.json()) as InboxResponse;
}
