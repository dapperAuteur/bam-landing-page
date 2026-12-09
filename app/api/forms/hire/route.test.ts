import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * POST /api/forms/hire and /api/forms/partner (lib/inbox/handleIntakeSubmission.ts),
 * verified by behavior. Each test below failed on the handler as it was before 2026-12-08:
 *   1. an address the WitUS Inbox refuses (zod's email pattern) passed the site and came
 *      back from the Inbox as a 400, which the visitor saw as a 502;
 *   2. the rate limiter counted the raw address while the audit row stored it with `<` and
 *      `>` stripped, so the per-email limit never matched the rows it counts;
 *   3. the "accepted" log line carried the visitor's email address (and, through `request`,
 *      the IP address); since the review of 2026-12-08 no log line on this path passes
 *      `request` at all;
 *   4. validation measured the raw text, so a name that cleans to "" reached the Inbox.
 *
 * Every collaborator is mocked: no network, no database, no real keys.
 */

interface InboxSubmissionArg {
  form_type: string;
  submitter_email?: string;
  submitter_name?: string;
  priority?: string;
  payload: Record<string, unknown>;
}

const { state, verifyRecaptcha, checkFormRateLimit, submitToInbox, insertOne, logInfo, logWarning, logError } = vi.hoisted(
  () => {
    const state = {
      recaptcha: { ok: true, score: 0.9 } as { ok: boolean; score?: number; reason?: string },
      rateLimited: false,
      inboxFails: false,
    };
    const verifyRecaptcha = vi.fn(async () => state.recaptcha);
    const checkFormRateLimit = vi.fn<
      (ip: string, email: string) => Promise<{ isLimited: boolean; reason?: string; nextAllowedTime?: Date }>
    >(async () =>
      state.rateLimited
        ? { isLimited: true, reason: "Exceeded hourly limit", nextAllowedTime: new Date() }
        : { isLimited: false }
    );
    const submitToInbox = vi.fn<(submission: InboxSubmissionArg) => Promise<{ ok: boolean; id: string }>>(
      async () => {
        // The shape signedFetch threw before 2026-12-09: the status plus the response body, which
        // can echo the submission. The handler must not log it.
        if (state.inboxFails) throw new Error('Inbox ingest failed: 400 {"ok":false,"echo":"pat@example.com"}');
        return { ok: true, id: "inbox-456" };
      }
    );
    const insertOne = vi.fn<(doc: Record<string, unknown>) => Promise<{ acknowledged: boolean }>>(
      async () => ({ acknowledged: true })
    );
    const logInfo = vi.fn<
      (context: string, message: string, options?: Record<string, unknown>) => Promise<null>
    >(async () => null);
    const logWarning = vi.fn<
      (context: string, message: string, options?: Record<string, unknown>) => Promise<null>
    >(async () => null);
    const logError = vi.fn<
      (context: string, message: string, options?: Record<string, unknown>) => Promise<null>
    >(async () => null);
    return { state, verifyRecaptcha, checkFormRateLimit, submitToInbox, insertOne, logInfo, logWarning, logError };
  }
);

vi.mock("@/lib/recaptcha/verify", () => ({ verifyRecaptcha }));
vi.mock("@/lib/inbox/formRateLimit", () => ({ checkFormRateLimit }));
vi.mock("@/lib/inbox/signedFetch", () => ({ submitToInbox }));
vi.mock("@/lib/db/mongodb", () => ({
  default: Promise.resolve({ db: () => ({ collection: () => ({ insertOne }) }) }),
}));
vi.mock("@/lib/logging/logger", () => ({
  LogContext: { SYSTEM: "system" },
  Logger: {
    info: logInfo,
    warning: logWarning,
    error: logError,
  },
}));

import { GET as hireGET, POST as hirePOST } from "./route";
import { POST as partnerPOST } from "../partner/route";

const VALID = {
  name: "Pat Recruiter",
  email: "Pat@Example.com",
  roleOrTitle: "Engineering Manager",
  company: "Example <Co>",
  link: "example.com/jobs/1",
  message: "We have a Developer Relations role that fits your background.",
  utm_source: "newsletter",
  utm_campaign: "winter",
  recaptchaToken: "test-token",
};

function post(path: string, body: unknown): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "198.51.100.23",
      "user-agent": "vitest-agent",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const hire = (body: unknown) => hirePOST(post("/api/forms/hire", body));
const partner = (body: unknown) => partnerPOST(post("/api/forms/partner", body));

beforeEach(() => {
  state.recaptcha = { ok: true, score: 0.9 };
  state.rateLimited = false;
  state.inboxFails = false;
  verifyRecaptcha.mockClear();
  checkFormRateLimit.mockClear();
  submitToInbox.mockClear();
  insertOne.mockClear();
  logInfo.mockClear();
  logWarning.mockClear();
  logError.mockClear();
});

/** Every log call on this path, at any level: none may carry `request` or personal data. */
function allLogCalls() {
  return [...logInfo.mock.calls, ...logWarning.mock.calls, ...logError.mock.calls];
}

function expectNoPersonalDataLogged() {
  for (const [, , options] of allLogCalls()) {
    // Passing `request` would make the logger record the IP address and user agent.
    expect(options).not.toHaveProperty("request");
  }
  const logged = JSON.stringify(allLogCalls());
  for (const personal of ["pat@example.com", "Pat@Example.com", "Pat Recruiter", "Developer Relations role", "198.51.100.23", "vitest-agent"]) {
    expect(logged).not.toContain(personal);
  }
}

describe("POST /api/forms/hire and /api/forms/partner", () => {
  it("sends a valid hire request to the Inbox at normal priority, cleaned", async () => {
    const response = await hire(VALID);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.success).toBe(true);
    // Hire keeps its own reply promise (the /speaking promise is separate).
    expect(json.message).toContain("within 24 hours");

    expect(verifyRecaptcha).toHaveBeenCalledWith("test-token", "hire_submit");
    expect(submitToInbox).toHaveBeenCalledTimes(1);
    const submission = submitToInbox.mock.calls[0][0];
    expect(submission).toMatchObject({
      form_type: "hire",
      submitter_email: "pat@example.com",
      submitter_name: "Pat Recruiter",
      priority: "normal",
    });
    expect(submission.payload).toMatchObject({
      name: "Pat Recruiter",
      email: "pat@example.com",
      role_or_title: "Engineering Manager",
      company: "Example Co",
      link: "example.com/jobs/1",
      source: "newsletter",
      campaign: "winter",
    });
    expect(JSON.stringify(submission)).not.toContain("test-token");
  });

  it("sends a partner request tagged partner, also at normal priority", async () => {
    const response = await partner(VALID);
    expect(response.status).toBe(200);
    expect(verifyRecaptcha).toHaveBeenCalledWith("test-token", "partner_submit");
    expect(submitToInbox.mock.calls[0][0]).toMatchObject({ form_type: "partner", priority: "normal" });
  });

  // 1. Email checked the way the Inbox checks it.
  it.each(["pat@example.c", "pat..x@example.com", ".pat@example.com", "pat@exa_mple.com", "pat@[203.0.113.7]"])(
    "rejects %s, which the Inbox would refuse, before the Inbox POST",
    async (email) => {
      const response = await hire({ ...VALID, email });
      expect(response.status).toBe(400);
      const json = await response.json();
      expect(Object.keys(json.errors)).toEqual(["email"]);
      expect(submitToInbox).not.toHaveBeenCalled();
      expect(insertOne).not.toHaveBeenCalled();
    }
  );

  it("accepts addresses the Inbox accepts", async () => {
    for (const email of ["o'brien@example.com", "pat+jobs@mail.example.co.uk", "PAT_1@Example.IO"]) {
      submitToInbox.mockClear();
      const response = await partner({ ...VALID, email });
      expect(response.status).toBe(200);
      expect(submitToInbox.mock.calls[0][0].submitter_email).toBe(email.toLowerCase());
    }
  });

  // 2. The limiter counts the address the audit row stores.
  it("rate limits on the same normalized address the audit row stores", async () => {
    const response = await hire({ ...VALID, email: "  <Pat@Example.com> " });
    expect(response.status).toBe(200);
    const [ip, limitedOn] = checkFormRateLimit.mock.calls[0];
    expect(ip).toBe("198.51.100.23");
    expect(limitedOn).toBe("pat@example.com");
    const audit = insertOne.mock.calls[0][0];
    expect((audit.payload as Record<string, unknown>).email).toBe(limitedOn);
    expect(submitToInbox.mock.calls[0][0].submitter_email).toBe(limitedOn);
  });

  it("answers 429 when rate limited and never reaches the Inbox", async () => {
    state.rateLimited = true;
    const response = await hire(VALID);
    expect(response.status).toBe(429);
    expect(submitToInbox).not.toHaveBeenCalled();
    expect(insertOne).not.toHaveBeenCalled();
    expect(logWarning).toHaveBeenCalledTimes(1);
    expectNoPersonalDataLogged();
  });

  // 3. No personal data in the info log.
  it("logs the Inbox id, not the visitor's email, name, message or IP address", async () => {
    await hire(VALID);
    expect(logInfo).toHaveBeenCalledTimes(1);
    const [, message, options] = logInfo.mock.calls[0];
    expect(message).toBe("hire form: submission accepted");
    // Passing `request` would make the logger record the IP address and user agent.
    expect(options).not.toHaveProperty("request");
    expect(options?.metadata).toEqual({ inboxId: "inbox-456", formType: "hire" });
    const logged = JSON.stringify(logInfo.mock.calls);
    for (const personal of ["pat@example.com", "Pat@Example.com", "Pat Recruiter", "Developer Relations role", "198.51.100.23", "vitest-agent"]) {
      expect(logged).not.toContain(personal);
    }
  });

  // 4. Validate what will be sent, not the raw text.
  it("rejects a name that is empty once cleaned, instead of sending an empty name", async () => {
    const response = await hire({ ...VALID, name: " <<< " });
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(Object.keys(json.errors)).toEqual(["name"]);
    expect(submitToInbox).not.toHaveBeenCalled();
  });

  it("measures the message after cleaning", async () => {
    const response = await partner({ ...VALID, message: "<<<<<<<<<<<<abc>>>>>>>>>>" });
    expect(response.status).toBe(400);
    expect(Object.keys((await response.json()).errors)).toEqual(["message"]);
    expect(submitToInbox).not.toHaveBeenCalled();
  });

  it("treats non-string fields as empty instead of crashing", async () => {
    const response = await hire({ ...VALID, name: 42, email: ["pat@example.com"], company: { a: 1 } });
    expect(response.status).toBe(400);
    expect(Object.keys((await response.json()).errors).sort()).toEqual(["email", "name"]);
    expect(submitToInbox).not.toHaveBeenCalled();
  });

  it("rejects a JSON body that is not an object", async () => {
    for (const body of [[VALID], null, "a string", 42]) {
      const response = await hire(JSON.stringify(body));
      expect(response.status).toBe(400);
    }
    expect(verifyRecaptcha).not.toHaveBeenCalled();
  });

  it("passes no token to reCAPTCHA when the token is not a string", async () => {
    state.recaptcha = { ok: false, reason: "missing-token" };
    const response = await hire({ ...VALID, recaptchaToken: { forged: true } });
    expect(response.status).toBe(400);
    expect(verifyRecaptcha).toHaveBeenCalledWith(undefined, "hire_submit");
    expect(checkFormRateLimit).not.toHaveBeenCalled();
    expect(logWarning).toHaveBeenCalledTimes(1);
    expectNoPersonalDataLogged();
  });

  it("answers 502 when the Inbox POST fails, and still writes the audit row", async () => {
    state.inboxFails = true;
    const response = await hire(VALID);
    expect(response.status).toBe(502);
    expect(insertOne).toHaveBeenCalledTimes(1);
    expect(insertOne.mock.calls[0][0]).toMatchObject({ inboxStatus: "error" });
    expect(logInfo).not.toHaveBeenCalled();
    expect(logError).toHaveBeenCalledTimes(1);
    // The form type and the HTTP status (unknown for an error that is not the Inbox's own),
    // never the thrown message.
    expect(logError.mock.calls[0][2]?.metadata).toEqual({ formType: "hire", httpStatus: null, failure: "unknown" });
    expectNoPersonalDataLogged();
  });

  it("logs only the error name when the audit write fails", async () => {
    insertOne.mockImplementationOnce(async () => {
      const error = new Error("E11000 duplicate key { payload.email: \"pat@example.com\" }");
      error.name = "MongoServerError";
      throw error;
    });
    const response = await hire(VALID);
    expect(response.status).toBe(200);
    expect(logError).toHaveBeenCalledTimes(1);
    expect(logError.mock.calls[0][2]?.metadata).toEqual({ formType: "hire", error: "MongoServerError" });
    expectNoPersonalDataLogged();
  });
});

describe("GET /api/forms/hire", () => {
  it("is not allowed", async () => {
    const response = await hireGET();
    expect(response.status).toBe(405);
  });
});
