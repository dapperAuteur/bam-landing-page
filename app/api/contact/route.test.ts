import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * POST /api/contact, verified by behavior, with the same standard as hire, partner, intake and
 * speaking (2026-12-08):
 *   - the shared Inbox email check (an address the Inbox refuses is a 400 here, not a lost
 *     mirror), cleaned values used for validation, rate limit, storage and the Inbox;
 *   - a 400, not a crash, for a body that is not an object or a field that is not a string;
 *   - no log line anywhere (contact_logs, system_logs, console) with the visitor's email, name,
 *     message, IP address or user agent;
 *   - the rate limit and spam check count `contact_submissions`, not the log.
 *
 * The contact logger and the rate limiter are real; the database, reCAPTCHA, the Inbox POST
 * and the system logger are mocked.
 */

interface Row {
  collection: string;
  doc: Record<string, unknown>;
}

const { state, inserted, counted, verifyRecaptcha, submitToInbox, logInfo, logWarning, logError } = vi.hoisted(() => {
  const state = {
    recaptcha: { ok: true, score: 0.9 } as { ok: boolean; score?: number; reason?: string },
    count: 0,
    inboxFails: false,
    insertFails: false,
  };
  const inserted: Row[] = [];
  const counted: { collection: string; query: Record<string, unknown> }[] = [];
  const verifyRecaptcha = vi.fn(async () => state.recaptcha);
  const submitToInbox = vi.fn(async (submission: Record<string, unknown>) => {
    void submission;
    if (state.inboxFails) throw new Error('Inbox ingest failed: 400 {"echo":"pat@example.com"}');
    return { ok: true, id: "inbox-1" };
  });
  type LogFn = (context: string, message: string, options?: Record<string, unknown>) => Promise<null>;
  const logInfo = vi.fn<LogFn>(async () => null);
  const logWarning = vi.fn<LogFn>(async () => null);
  const logError = vi.fn<LogFn>(async () => null);
  return { state, inserted, counted, verifyRecaptcha, submitToInbox, logInfo, logWarning, logError };
});

vi.mock("@/lib/recaptcha/verify", () => ({ verifyRecaptcha }));
vi.mock("@/lib/inbox/signedFetch", () => ({ submitToInbox }));
vi.mock("@/lib/logging/logger", () => ({
  LogContext: { SYSTEM: "system" },
  Logger: { info: logInfo, warning: logWarning, error: logError },
}));
vi.mock("@/lib/db/mongodb", () => ({
  default: Promise.resolve({
    db: () => ({
      collection: (name: string) => ({
        insertOne: async (doc: Record<string, unknown>) => {
          if (state.insertFails && name === "contact_submissions") {
            const error = new Error('E11000 duplicate key { email: "pat@example.com" }');
            error.name = "MongoServerError";
            throw error;
          }
          inserted.push({ collection: name, doc });
          return { insertedId: { toString: () => `${name}-id` } };
        },
        countDocuments: async (query: Record<string, unknown>) => {
          counted.push({ collection: name, query });
          return state.count;
        },
      }),
    }),
  }),
}));

import { GET, POST } from "./route";

const VALID = {
  name: "  Pat <Visitor> ",
  email: " Pat@Example.com ",
  serviceType: "Voiceover Services",
  projectDetails: "I need a narrator for a short film about the river trail.",
  recaptchaToken: "test-token",
};

const PERSONAL = [
  "pat@example.com",
  "Pat@Example.com",
  "Pat Visitor",
  "river trail",
  "198.51.100.9",
  "vitest-agent",
];

function post(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/contact", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "198.51.100.9",
      "user-agent": "vitest-agent",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const consoleCalls: unknown[][] = [];

beforeEach(() => {
  state.recaptcha = { ok: true, score: 0.9 };
  state.count = 0;
  state.inboxFails = false;
  state.insertFails = false;
  inserted.length = 0;
  counted.length = 0;
  consoleCalls.length = 0;
  for (const mock of [verifyRecaptcha, submitToInbox, logInfo, logWarning, logError]) mock.mockClear();
  for (const method of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      consoleCalls.push(args);
    });
  }
});

/** Every log write on this path: contact_logs rows, system logger calls, console lines. */
function expectNoPersonalDataLogged() {
  const logRows = inserted.filter((row) => row.collection !== "contact_submissions");
  const systemCalls = [...logInfo.mock.calls, ...logWarning.mock.calls, ...logError.mock.calls];
  for (const [, , options] of systemCalls) expect(options ?? {}).not.toHaveProperty("request");
  const logged = JSON.stringify([logRows, systemCalls, consoleCalls]);
  for (const personal of PERSONAL) expect(logged).not.toContain(personal);
}

function submissionRow(): Record<string, unknown> | undefined {
  return inserted.find((row) => row.collection === "contact_submissions")?.doc;
}

describe("POST /api/contact", () => {
  it("stores and mirrors the cleaned values", async () => {
    const response = await POST(post(VALID));
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.success).toBe(true);
    expect(json.message).not.toMatch(/[–—!]/);

    expect(submissionRow()).toMatchObject({
      name: "Pat Visitor",
      email: "pat@example.com",
      serviceType: "Voiceover Services",
      ipAddress: "198.51.100.9",
    });
    expect(submitToInbox).toHaveBeenCalledTimes(1);
    expect(submitToInbox.mock.calls[0][0]).toMatchObject({
      form_type: "contact",
      submitter_email: "pat@example.com",
      submitter_name: "Pat Visitor",
      payload: { name: "Pat Visitor", email: "pat@example.com", service_type: "Voiceover Services" },
    });
  });

  it("accepts the form's default service type, Developer Relations (was refused)", async () => {
    const response = await POST(post({ ...VALID, serviceType: "Developer Relations" }));
    expect(response.status).toBe(200);
    expect(submitToInbox).toHaveBeenCalledTimes(1);
  });

  it("rate limits on contact_submissions by IP and the cleaned email, not on the log", async () => {
    await POST(post(VALID));
    const limiterQueries = counted.filter((call) => "ipAddress" in call.query || "email" in call.query);
    expect(limiterQueries.length).toBeGreaterThan(0);
    for (const call of counted) expect(call.collection).toBe("contact_submissions");
    expect(counted.some((call) => call.query.email === "pat@example.com")).toBe(true);
    expect(counted.some((call) => call.query.ipAddress === "198.51.100.9")).toBe(true);
  });

  it("answers 429 when rate limited and never reaches the Inbox", async () => {
    state.count = 3;
    const response = await POST(post(VALID));
    expect(response.status).toBe(429);
    expect(submitToInbox).not.toHaveBeenCalled();
    expect(submissionRow()).toBeUndefined();
  });

  it("rejects an address the Inbox would refuse, before storing or sending", async () => {
    const response = await POST(post({ ...VALID, email: "pat@example.c" }));
    expect(response.status).toBe(400);
    expect(Object.keys((await response.json()).errors)).toEqual(["email"]);
    expect(submitToInbox).not.toHaveBeenCalled();
    expect(submissionRow()).toBeUndefined();
  });

  it("rejects a name that is empty once cleaned", async () => {
    const response = await POST(post({ ...VALID, name: " <<< " }));
    expect(response.status).toBe(400);
    expect(Object.keys((await response.json()).errors)).toEqual(["name"]);
    expect(submitToInbox).not.toHaveBeenCalled();
  });

  it("answers 400, not a crash, for a field that is not a string", async () => {
    const response = await POST(post({ ...VALID, name: { first: "Pat" }, projectDetails: ["x"] }));
    expect(response.status).toBe(400);
    expect(Object.keys((await response.json()).errors).sort()).toEqual(["name", "projectDetails"]);
  });

  it("answers 400 for a body that is not JSON or not an object", async () => {
    for (const body of ["{not json", JSON.stringify([VALID]), "null", '"text"', "42"]) {
      const response = await POST(post(body));
      expect(response.status).toBe(400);
    }
    expect(verifyRecaptcha).not.toHaveBeenCalled();
    expect(submitToInbox).not.toHaveBeenCalled();
  });

  it("passes no token to reCAPTCHA when the token is not a string", async () => {
    state.recaptcha = { ok: false, reason: "missing-token" };
    const response = await POST(post({ ...VALID, recaptchaToken: { forged: true } }));
    expect(response.status).toBe(400);
    expect(verifyRecaptcha).toHaveBeenCalledWith(undefined, "contact_submit");
  });

  it("logs no personal data on the success, validation, rate-limit and reCAPTCHA paths", async () => {
    await POST(post(VALID));
    await POST(post({ ...VALID, email: "pat@example.c" }));
    state.count = 3;
    await POST(post(VALID));
    state.count = 0;
    state.recaptcha = { ok: false, reason: "low-score", score: 0.1 };
    await POST(post(VALID));
    const logRows = inserted.filter((row) => row.collection === "contact_logs");
    expect(logRows.length).toBe(4);
    for (const row of logRows) {
      expect(row.doc).not.toHaveProperty("email");
      expect(row.doc).not.toHaveProperty("ipAddress");
      expect(row.doc).not.toHaveProperty("userAgent");
    }
    expect(logRows[1].doc.metadata).toMatchObject({ invalidFields: ["email"] });
    expectNoPersonalDataLogged();
  });

  it("logs no personal data when the Inbox or the database fails", async () => {
    state.inboxFails = true;
    const ok = await POST(post(VALID));
    // MongoDB is the system of record: a failed mirror does not fail the visitor.
    expect(ok.status).toBe(200);
    expect(logError.mock.calls[0][2]).toEqual({
      metadata: { formType: "contact", httpStatus: null, failure: "unknown" },
    });

    state.inboxFails = false;
    state.insertFails = true;
    const failed = await POST(post(VALID));
    expect(failed.status).toBe(500);
    expect(logError.mock.calls[1][2]?.metadata).toMatchObject({ formType: "contact", error: "MongoServerError" });
    expectNoPersonalDataLogged();
  });

  it("answers a spam submission as a success, stores nothing, and logs no personal data", async () => {
    const response = await POST(
      post({
        ...VALID,
        email: "pat@tempmail.com",
        projectDetails: "Crypto investment money, seo backlinks for the river trail.",
      })
    );
    expect(response.status).toBe(200);
    expect(submissionRow()).toBeUndefined();
    expect(submitToInbox).not.toHaveBeenCalled();
    const spamRow = inserted.find((row) => row.collection === "contact_logs")?.doc;
    expect(spamRow).toMatchObject({ status: "spam" });
    expect(JSON.stringify(inserted)).not.toContain("pat@tempmail.com");
    expectNoPersonalDataLogged();
  });
});

describe("GET /api/contact", () => {
  it("is not allowed", async () => {
    expect((await GET()).status).toBe(405);
  });
});
