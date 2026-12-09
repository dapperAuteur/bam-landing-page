import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * What this site sends the WitUS Inbox, checked against the Inbox's own ingest schema
 * (witus-inbox app/api/ingest/route.ts): submitter_name is min(1) when present and
 * submitter_email must pass zod's email check when present. Either one failing gets the
 * WHOLE submission a 400, and the mirror is lost. Learn.WitUS lost problem reports this way
 * on 2026-12-09 (accounts named ""), so every path here goes through one shaping function,
 * applied inside submitToInbox.
 */

const { logError } = vi.hoisted(() => ({ logError: vi.fn(async () => null) }));

vi.mock("@/lib/logging/logger", () => ({
  LogContext: { SYSTEM: "system" },
  Logger: { error: logError, info: vi.fn(), warning: vi.fn() },
}));

import { toInboxContract, INBOX_NAME_MAX } from "../inbox/inboxContract";
import { submitToInbox } from "../inbox/signedFetch";
import { notifyInbox } from "../inbox/notifyInbox";
import { InboxDispatchError, inboxFailureLog } from "../inbox/inboxError";

const BASE = { form_type: "gallery-comment", payload: { galleryId: "g1" } };

describe("toInboxContract", () => {
  it("leaves out an empty or whitespace-only submitter_name", () => {
    expect(toInboxContract({ ...BASE, submitter_name: "" })).not.toHaveProperty("submitter_name");
    expect(toInboxContract({ ...BASE, submitter_name: "   " })).not.toHaveProperty("submitter_name");
  });

  it("trims a name and cuts it to the Inbox's limit", () => {
    expect(toInboxContract({ ...BASE, submitter_name: "  Sam Client " }).submitter_name).toBe("Sam Client");
    const long = "a".repeat(INBOX_NAME_MAX + 20);
    expect(toInboxContract({ ...BASE, submitter_name: long }).submitter_name).toHaveLength(INBOX_NAME_MAX);
  });

  it("leaves out an empty, malformed or overlong submitter_email", () => {
    for (const bad of ["", "   ", "nope", "sam@example.c", "sam@@example.com", `${"a".repeat(250)}@example.com`]) {
      expect(toInboxContract({ ...BASE, submitter_email: bad })).not.toHaveProperty("submitter_email");
    }
  });

  it("keeps a valid email, trimmed", () => {
    expect(toInboxContract({ ...BASE, submitter_email: " sam@example.com " }).submitter_email).toBe(
      "sam@example.com"
    );
  });

  it("changes nothing else", () => {
    const shaped = toInboxContract({ ...BASE, priority: "high", submitter_name: "Sam" });
    expect(shaped).toEqual({ ...BASE, priority: "high", submitter_name: "Sam" });
  });
});

describe("submitToInbox", () => {
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();

  beforeEach(() => {
    vi.stubEnv("INBOX_INGEST_URL", "https://inbox.test/api/ingest");
    vi.stubEnv("INBOX_INGEST_SECRET", "test-secret");
    vi.stubEnv("INBOX_SOURCE_SLUG", "test-site");
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: true, id: "inbox-1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    logError.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  function sentBody(): Record<string, unknown> {
    return JSON.parse(String(fetchMock.mock.calls[0][1].body));
  }

  it("never sends an empty submitter_name or a bad submitter_email", async () => {
    // The gallery routes send a gallery's clientName, which can be "".
    await submitToInbox({ ...BASE, submitter_name: "", submitter_email: "" });
    const body = sentBody();
    expect(body).not.toHaveProperty("submitter_name");
    expect(body).not.toHaveProperty("submitter_email");
    expect(body).toMatchObject({ form_type: "gallery-comment", priority: "normal", payload: { galleryId: "g1" } });
  });

  it("sends a good name and email as given", async () => {
    await submitToInbox({ ...BASE, submitter_name: "Sam Client", submitter_email: "sam@example.com" });
    expect(sentBody()).toMatchObject({ submitter_name: "Sam Client", submitter_email: "sam@example.com" });
  });

  it("throws the HTTP status only, never the response body", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ok: false, echo: "sam@example.com" }), { status: 400 })
    );
    const error = await submitToInbox({ ...BASE, submitter_email: "sam@example.com" }).catch((e) => e);
    expect(error).toBeInstanceOf(InboxDispatchError);
    expect(error.httpStatus).toBe(400);
    expect(error.message).toBe("Inbox ingest failed: HTTP 400");
    expect(error.message).not.toContain("sam@example.com");
  });

  it("names a network failure without its details", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed: connect ECONNREFUSED 10.0.0.1:443"));
    const error = await submitToInbox(BASE).catch((e) => e);
    expect(error).toBeInstanceOf(InboxDispatchError);
    expect(error.kind).toBe("network");
    expect(error.httpStatus).toBeNull();
  });

  it("refuses to send without its environment", async () => {
    vi.stubEnv("INBOX_INGEST_SECRET", "");
    const error = await submitToInbox(BASE).catch((e) => e);
    expect(error).toBeInstanceOf(InboxDispatchError);
    expect(error.kind).toBe("config");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("notifyInbox logs the form type and HTTP status, not the body, the email or the request", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ok: false, echo: "sam@example.com" }), { status: 401 })
    );
    await notifyInbox({ ...BASE, submitter_email: "sam@example.com", submitter_name: "Sam Client" });
    expect(logError).toHaveBeenCalledTimes(1);
    const [, message, options] = logError.mock.calls[0] as unknown as [string, string, Record<string, unknown>];
    expect(message).toBe("Inbox dispatch failed (gallery-comment)");
    expect(options).toEqual({ metadata: { formType: "gallery-comment", httpStatus: 401, failure: "http" } });
    expect(JSON.stringify(logError.mock.calls)).not.toMatch(/sam@example\.com|Sam Client/);
  });
});

describe("inboxFailureLog", () => {
  it("reports an unknown error without its message", () => {
    expect(inboxFailureLog("contact", new Error("Inbox ingest failed: 400 {\"echo\":\"sam@example.com\"}"))).toEqual({
      formType: "contact",
      httpStatus: null,
      failure: "unknown",
    });
  });
});
