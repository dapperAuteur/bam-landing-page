import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * POST /api/forms/intake (lib/inbox/handleSurveySubmission.ts), verified by behavior.
 * Each test marked "(was broken)" failed on the handler as it was before the review of
 * 2026-12-08, which brought /intake to the same rules as hire and partner:
 *   - the "accepted" log line carried the visitor's email, and every log line passed
 *     `request`, so the logger recorded the IP address and user agent;
 *   - the audit-write error logged the driver's message, which can echo the document;
 *   - validation measured the raw text, so a name that cleans to "" reached the Inbox,
 *     which refuses an empty `submitter_name` (the visitor saw a 502);
 *   - a JSON body that is not an object, or a field that is not a string, crashed the
 *     handler (a 500) instead of answering 400.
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

type LogFn = (context: string, message: string, options?: Record<string, unknown>) => Promise<null>;

const { state, verifyRecaptcha, checkFormRateLimit, submitToInbox, insertOne, logInfo, logWarning, logError } =
  vi.hoisted(() => {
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
        // The shape signedFetch threw before 2026-12-09: the status plus the response body.
        if (state.inboxFails) throw new Error('Inbox ingest failed: 400 {"ok":false,"echo":"robin@example.com"}');
        return { ok: true, id: "inbox-789" };
      }
    );
    const insertOne = vi.fn<(doc: Record<string, unknown>) => Promise<{ acknowledged: boolean }>>(
      async () => ({ acknowledged: true })
    );
    const logInfo = vi.fn<LogFn>(async () => null);
    const logWarning = vi.fn<LogFn>(async () => null);
    const logError = vi.fn<LogFn>(async () => null);
    return { state, verifyRecaptcha, checkFormRateLimit, submitToInbox, insertOne, logInfo, logWarning, logError };
  });

vi.mock("@/lib/recaptcha/verify", () => ({ verifyRecaptcha }));
vi.mock("@/lib/inbox/formRateLimit", () => ({ checkFormRateLimit }));
vi.mock("@/lib/inbox/signedFetch", () => ({ submitToInbox }));
vi.mock("@/lib/db/mongodb", () => ({
  default: Promise.resolve({ db: () => ({ collection: () => ({ insertOne }) }) }),
}));
vi.mock("@/lib/logging/logger", () => ({
  LogContext: { SYSTEM: "system" },
  Logger: { info: logInfo, warning: logWarning, error: logError },
}));

import { GET, POST } from "./route";

const VALID = {
  name: "Robin Founder",
  email: "Robin@Example.com",
  role: "Founder",
  company: "Example <Labs>",
  projectName: "Field notes",
  oneLinePitch: "A field notebook app for park rangers.",
  coreProblem: "Rangers write notes on paper and lose them before they reach the office.",
  users: "Park rangers",
  platforms: ["web", "ios"],
  mustHaves: "Offline notes, photo upload, sync when back online.",
  niceToHaves: "",
  integrations: "",
  targetDate: "Spring",
  budgetRange: "15k_50k",
  urgency: "soon",
  decisionMakers: "Me",
  nextStep: "call",
  referrer: "",
  notes: "",
  utm_source: "newsletter",
  utm_campaign: "winter",
  recaptchaToken: "test-token",
};

const PERSONAL = ["robin@example.com", "Robin@Example.com", "Robin Founder", "park rangers", "198.51.100.42", "vitest-agent"];

function post(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/forms/intake", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "198.51.100.42",
      "user-agent": "vitest-agent",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const intake = (body: unknown) => POST(post(body));

function allLogCalls() {
  return [...logInfo.mock.calls, ...logWarning.mock.calls, ...logError.mock.calls];
}

function expectNoPersonalDataLogged() {
  for (const [, , options] of allLogCalls()) {
    // Passing `request` would make the logger record the IP address and user agent.
    expect(options).not.toHaveProperty("request");
  }
  const logged = JSON.stringify(allLogCalls());
  for (const personal of PERSONAL) expect(logged).not.toContain(personal);
}

beforeEach(() => {
  state.recaptcha = { ok: true, score: 0.9 };
  state.rateLimited = false;
  state.inboxFails = false;
  for (const mock of [verifyRecaptcha, checkFormRateLimit, submitToInbox, insertOne, logInfo, logWarning, logError]) {
    mock.mockClear();
  }
});

describe("POST /api/forms/intake", () => {
  it("sends a valid intake to the Inbox as client-intake at normal priority, cleaned", async () => {
    const response = await intake(VALID);
    expect(response.status).toBe(200);
    expect((await response.json()).success).toBe(true);

    expect(verifyRecaptcha).toHaveBeenCalledWith("test-token", "intake_submit");
    const submission = submitToInbox.mock.calls[0][0];
    expect(submission).toMatchObject({
      form_type: "client-intake",
      submitter_email: "robin@example.com",
      submitter_name: "Robin Founder",
      priority: "normal",
    });
    // The payload keys the Inbox and the triage agent already read stay the same.
    expect(submission.payload).toEqual({
      name: "Robin Founder",
      email: "robin@example.com",
      role: "Founder",
      company: "Example Labs",
      project_name: "Field notes",
      one_line_pitch: "A field notebook app for park rangers.",
      core_problem: "Rangers write notes on paper and lose them before they reach the office.",
      users: "Park rangers",
      platforms: ["web", "ios"],
      must_haves: "Offline notes, photo upload, sync when back online.",
      nice_to_haves: "",
      integrations: "",
      target_date: "Spring",
      budget_range: "15k_50k",
      urgency: "soon",
      decision_makers: "Me",
      next_step: "call",
      referrer: "",
      notes: "",
      utm_source: "newsletter",
      utm_campaign: "winter",
    });
    expect(JSON.stringify(submission)).not.toContain("test-token");
  });

  it("rate limits on the same normalized address the audit row stores and the Inbox gets", async () => {
    const response = await intake({ ...VALID, email: "  <Robin@Example.com> " });
    expect(response.status).toBe(200);
    const [ip, limitedOn] = checkFormRateLimit.mock.calls[0];
    expect(ip).toBe("198.51.100.42");
    expect(limitedOn).toBe("robin@example.com");
    expect((insertOne.mock.calls[0][0].payload as Record<string, unknown>).email).toBe(limitedOn);
    expect(submitToInbox.mock.calls[0][0].submitter_email).toBe(limitedOn);
  });

  it.each(["robin@example.c", "robin..x@example.com", "robin@[203.0.113.7]"])(
    "rejects %s, which the Inbox would refuse, before the Inbox POST",
    async (email) => {
      const response = await intake({ ...VALID, email });
      expect(response.status).toBe(400);
      expect(Object.keys((await response.json()).errors)).toEqual(["email"]);
      expect(submitToInbox).not.toHaveBeenCalled();
    }
  );

  it("logs the Inbox id and form type only (was broken)", async () => {
    await intake(VALID);
    expect(logInfo).toHaveBeenCalledTimes(1);
    expect(logInfo.mock.calls[0][2]?.metadata).toEqual({ inboxId: "inbox-789", formType: "client-intake" });
    expectNoPersonalDataLogged();
  });

  it("logs no IP address when reCAPTCHA fails or the rate limit trips (was broken)", async () => {
    state.recaptcha = { ok: false, reason: "low-score", score: 0.1 };
    expect((await intake(VALID)).status).toBe(400);
    state.recaptcha = { ok: true, score: 0.9 };
    state.rateLimited = true;
    expect((await intake(VALID)).status).toBe(429);
    expect(logWarning).toHaveBeenCalledTimes(2);
    expect(submitToInbox).not.toHaveBeenCalled();
    expectNoPersonalDataLogged();
  });

  it("logs only the error name when the audit write fails (was broken)", async () => {
    insertOne.mockImplementationOnce(async () => {
      const error = new Error('E11000 duplicate key { payload.email: "robin@example.com" }');
      error.name = "MongoServerError";
      throw error;
    });
    const response = await intake(VALID);
    expect(response.status).toBe(200);
    expect(logError.mock.calls[0][2]?.metadata).toEqual({ formType: "client-intake", error: "MongoServerError" });
    expectNoPersonalDataLogged();
  });

  it("answers 502 when the Inbox POST fails, still writes the audit row, and logs no personal data", async () => {
    state.inboxFails = true;
    const response = await intake(VALID);
    expect(response.status).toBe(502);
    expect(insertOne.mock.calls[0][0]).toMatchObject({ inboxStatus: "error" });
    expect(logInfo).not.toHaveBeenCalled();
    expect(logError.mock.calls[0][2]?.metadata).toEqual({
      formType: "client-intake",
      httpStatus: null,
      failure: "unknown",
    });
    expectNoPersonalDataLogged();
  });

  it("rejects a name that is empty once cleaned, instead of sending an empty name (was broken)", async () => {
    const response = await intake({ ...VALID, name: " <<< " });
    expect(response.status).toBe(400);
    expect(Object.keys((await response.json()).errors)).toEqual(["name"]);
    expect(submitToInbox).not.toHaveBeenCalled();
  });

  it("measures the pitch after cleaning", async () => {
    const response = await intake({ ...VALID, oneLinePitch: "<<<<<<ab>>>>>>" });
    expect(response.status).toBe(400);
    expect(Object.keys((await response.json()).errors)).toEqual(["oneLinePitch"]);
  });

  it("treats non-string fields as empty instead of crashing (was broken)", async () => {
    const response = await intake({ ...VALID, name: 42, email: ["robin@example.com"], notes: { a: 1 } });
    expect(response.status).toBe(400);
    expect(Object.keys((await response.json()).errors).sort()).toEqual(["email", "name"]);
    expect(submitToInbox).not.toHaveBeenCalled();
  });

  it("rejects a JSON body that is not an object (was broken)", async () => {
    for (const body of [[VALID], null, "a string", 42]) {
      expect((await intake(JSON.stringify(body))).status).toBe(400);
    }
    expect(verifyRecaptcha).not.toHaveBeenCalled();
  });

  it("keeps the option checks: unknown values are errors, empty and null are unset", async () => {
    const bad = await intake({ ...VALID, budgetRange: "a lot", urgency: 3, nextStep: "fax", platforms: ["web", "fax"] });
    expect(bad.status).toBe(400);
    expect(Object.keys((await bad.json()).errors).sort()).toEqual(["budgetRange", "nextStep", "platforms", "urgency"]);

    const unset = await intake({ ...VALID, budgetRange: "", urgency: null, nextStep: "", platforms: [] });
    expect(unset.status).toBe(200);
    expect(submitToInbox.mock.calls[0][0].payload).toMatchObject({
      budget_range: "",
      urgency: "",
      next_step: "",
      platforms: [],
    });
  });
});

describe("GET /api/forms/intake", () => {
  it("is not allowed", async () => {
    expect((await GET()).status).toBe(405);
  });
});
