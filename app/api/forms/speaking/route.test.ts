import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * POST /api/forms/speaking, verified by behavior. The route must:
 *   - reject before doing any work when reCAPTCHA fails or the rate limit trips;
 *   - reject bad input with per-field errors and never reach the Inbox;
 *   - send a good request to the WitUS Inbox tagged `speaking-invite` (not `hire`,
 *     `partner` or `guest-speaker`), sanitized, with consent recorded;
 *   - answer 502 when the Inbox POST fails (the Inbox is the system of record), while
 *     still writing the audit row the rate limiter counts.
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
    const checkFormRateLimit = vi.fn(async () =>
      state.rateLimited
        ? { isLimited: true, reason: "Exceeded hourly limit", nextAllowedTime: new Date() }
        : { isLimited: false }
    );
    const submitToInbox = vi.fn<(submission: InboxSubmissionArg) => Promise<{ ok: boolean; id: string }>>(
      async () => {
        // The shape signedFetch threw before 2026-12-09: the status plus the response body.
        if (state.inboxFails) throw new Error('Inbox ingest failed: 401 {"ok":false,"echo":"sam@example.com"}');
        return { ok: true, id: "inbox-123" };
      }
    );
    const insertOne = vi.fn<(doc: Record<string, unknown>) => Promise<{ acknowledged: boolean }>>(
      async () => ({ acknowledged: true })
    );
    type LogFn = (
      context: string,
      message: string,
      options?: { metadata?: unknown; request?: unknown }
    ) => Promise<null>;
    const logInfo = vi.fn<LogFn>(async () => null);
    const logWarning = vi.fn<LogFn>(async () => null);
    const logError = vi.fn<LogFn>(async () => null);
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

import { GET, POST } from "./route";

const VALID = {
  name: "Sam Host",
  email: "Sam@Example.com",
  organization: "The <b>Example</b> Show",
  requestType: "podcast",
  topic: "Testing AI agents",
  formatAndLength: "45-minute interview",
  dates: "Any Tuesday in March",
  setting: "in_person",
  location: "Indianapolis",
  audienceSize: "200_1000",
  recording: "recorded_shareable",
  budget: "honorarium_and_travel",
  budgetDetails: "$500 plus airfare",
  link: "https://example.com/show",
  message: "We would love to have you on to talk about evals.",
  consent: true,
  utm_source: "newsletter",
  utm_campaign: "spring",
  recaptchaToken: "test-token",
};

function post(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/forms/speaking", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "203.0.113.7",
      "user-agent": "vitest-agent",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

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

/**
 * No log line on this path, at any level, may carry personal data: no email, name or
 * message, and no `request`, which would make the logger record the IP address and user agent.
 */
function expectNoPersonalDataLogged() {
  const calls = [...logInfo.mock.calls, ...logWarning.mock.calls, ...logError.mock.calls];
  for (const [, , options] of calls) expect(options).not.toHaveProperty("request");
  const logged = JSON.stringify(calls);
  for (const personal of ["sam@example.com", "Sam@Example.com", "Sam Host", "talk about evals", "203.0.113.7", "vitest-agent"]) {
    expect(logged).not.toContain(personal);
  }
}

describe("POST /api/forms/speaking", () => {
  it("sends a valid request to the Inbox tagged speaking-invite", async () => {
    const response = await POST(post(VALID));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.success).toBe(true);
    expect(json.message).not.toMatch(/[\u2013\u2014!]/);
    // The confirmation makes the same promise as the page: two business days, not 24 hours.
    expect(json.message).toContain("within two business days");
    expect(json.message).not.toMatch(/24 hours/);

    expect(verifyRecaptcha).toHaveBeenCalledWith("test-token", "speaking_submit");
    expect(checkFormRateLimit).toHaveBeenCalledWith("203.0.113.7", "sam@example.com");

    expect(submitToInbox).toHaveBeenCalledTimes(1);
    const submission = submitToInbox.mock.calls[0][0];
    expect(submission.form_type).toBe("speaking-invite");
    expect(submission.submitter_email).toBe("sam@example.com");
    expect(submission.submitter_name).toBe("Sam Host");
    // High, so the Inbox sends its SMS alert. Hire and partner stay "normal".
    expect(submission.priority).toBe("high");
    expect(submission.payload).toMatchObject({
      name: "Sam Host",
      email: "sam@example.com",
      organization: "The bExample/b Show",
      request_type: "podcast",
      topic: "Testing AI agents",
      format_and_length: "45-minute interview",
      dates: "Any Tuesday in March",
      setting: "in_person",
      location: "Indianapolis",
      audience_size: "200_1000",
      recording: "recorded_shareable",
      budget: "honorarium_and_travel",
      budget_details: "$500 plus airfare",
      link: "https://example.com/show",
      consent_to_contact: true,
      utm_source: "newsletter",
      utm_campaign: "spring",
    });
    expect(typeof submission.payload.consent_at).toBe("string");
    // The reCAPTCHA token is not forwarded.
    expect(JSON.stringify(submission)).not.toContain("test-token");
  });

  it("writes an audit row the rate limiter can count", async () => {
    await POST(post(VALID));
    expect(insertOne).toHaveBeenCalledTimes(1);
    const audit = insertOne.mock.calls[0][0];
    expect(audit).toMatchObject({
      formType: "speaking",
      inboxStatus: "ok",
      inboxId: "inbox-123",
      ipAddress: "203.0.113.7",
    });
    expect((audit.payload as Record<string, unknown>).email).toBe("sam@example.com");
    expect(audit.submittedAt).toBeInstanceOf(Date);
  });

  it("does not log the visitor's email, name, message, IP address or user agent", async () => {
    await POST(post(VALID));
    expect(logInfo).toHaveBeenCalledTimes(1);
    expect(logInfo.mock.calls[0][2]?.metadata).toEqual({ inboxId: "inbox-123", formType: "speaking-invite" });
    expectNoPersonalDataLogged();
  });

  it("logs no personal data on the reCAPTCHA, rate-limit and failure paths either", async () => {
    state.recaptcha = { ok: false, reason: "low-score", score: 0.1 };
    await POST(post(VALID));
    state.recaptcha = { ok: true, score: 0.9 };
    state.rateLimited = true;
    await POST(post(VALID));
    state.rateLimited = false;
    state.inboxFails = true;
    insertOne.mockImplementationOnce(async () => {
      const error = new Error('E11000 duplicate key { payload.email: "sam@example.com" }');
      error.name = "MongoServerError";
      throw error;
    });
    await POST(post(VALID));
    expect(logWarning).toHaveBeenCalledTimes(2);
    expect(logError).toHaveBeenCalledTimes(2);
    expect(logError.mock.calls[1][2]?.metadata).toEqual({
      formType: "speaking-invite",
      error: "MongoServerError",
    });
    expectNoPersonalDataLogged();
  });

  it("rejects a failed reCAPTCHA before any other work", async () => {
    state.recaptcha = { ok: false, reason: "low-score", score: 0.1 };
    const response = await POST(post(VALID));
    expect(response.status).toBe(400);
    expect((await response.json()).success).toBe(false);
    expect(checkFormRateLimit).not.toHaveBeenCalled();
    expect(submitToInbox).not.toHaveBeenCalled();
    expect(insertOne).not.toHaveBeenCalled();
  });

  it("answers 429 when rate limited and never reaches the Inbox", async () => {
    state.rateLimited = true;
    const response = await POST(post(VALID));
    expect(response.status).toBe(429);
    const json = await response.json();
    expect(json.success).toBe(false);
    expect(json.message).toMatch(/try again/i);
    // The limit that tripped may be a daily one, so the message must not promise an hour.
    expect(json.message).not.toMatch(/hour/i);
    expect(submitToInbox).not.toHaveBeenCalled();
  });

  it("rate limits by the same address the audit row stores", async () => {
    // Characters the server strips must not give a sender a fresh per-email count.
    await POST(post({ ...VALID, email: "  Sa<m@Example.com " }));
    const limitedOn = checkFormRateLimit.mock.calls[0] as unknown as [string, string];
    expect(limitedOn[1]).toBe("sam@example.com");
  });

  it("rejects an address the Inbox schema would refuse, before the Inbox POST", async () => {
    const response = await POST(post({ ...VALID, email: "sam@example.c" }));
    expect(response.status).toBe(400);
    expect(Object.keys((await response.json()).errors)).toEqual(["email"]);
    expect(submitToInbox).not.toHaveBeenCalled();
  });

  it("returns per-field errors for bad input and never reaches the Inbox", async () => {
    const response = await POST(
      post({ ...VALID, requestType: "keynote", location: "", consent: false, email: "nope" })
    );
    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.success).toBe(false);
    expect(Object.keys(json.errors).sort()).toEqual(["consent", "email", "location", "requestType"]);
    expect(submitToInbox).not.toHaveBeenCalled();
    expect(insertOne).not.toHaveBeenCalled();
  });

  it("answers 502 when the Inbox POST fails, and still writes the audit row", async () => {
    state.inboxFails = true;
    const response = await POST(post(VALID));
    expect(response.status).toBe(502);
    const json = await response.json();
    expect(json.success).toBe(false);
    expect(json.message).toContain("contact@brandanthonymcdonald.com");
    expect(insertOne).toHaveBeenCalledTimes(1);
    expect(insertOne.mock.calls[0][0]).toMatchObject({ inboxStatus: "error" });
    expect(logError.mock.calls[0][2]?.metadata).toEqual({
      formType: "speaking-invite",
      httpStatus: null,
      failure: "unknown",
    });
    expectNoPersonalDataLogged();
  });

  it("rejects a body that is not JSON", async () => {
    const response = await POST(post("{not json"));
    expect(response.status).toBe(400);
    expect(verifyRecaptcha).not.toHaveBeenCalled();
  });

  it("rejects a JSON body that is not an object", async () => {
    for (const body of [[VALID], null, "a string", 42]) {
      const response = await POST(post(JSON.stringify(body)));
      expect(response.status).toBe(400);
    }
    expect(submitToInbox).not.toHaveBeenCalled();
  });

  it("passes no token to reCAPTCHA when the token is not a string", async () => {
    state.recaptcha = { ok: false, reason: "missing-token" };
    await POST(post({ ...VALID, recaptchaToken: { forged: true } }));
    expect(verifyRecaptcha).toHaveBeenCalledWith(undefined, "speaking_submit");
  });
});

describe("GET /api/forms/speaking", () => {
  it("is not allowed", async () => {
    const response = await GET();
    expect(response.status).toBe(405);
  });
});
