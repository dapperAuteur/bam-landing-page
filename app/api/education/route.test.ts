import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * POST /api/education (and its second address, /api/better-vice-club-education), held to the
 * standard of the other public forms: the WitUS Inbox's email check, cleaned values, a 400 for
 * a body that is not an object, no personal data in any log line, and a rate limit that
 * counts `education_submissions` instead of the log. The education logger and the limiter are
 * real; the database, reCAPTCHA, the Inbox POST and the system logger are mocked.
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
  };
  const inserted: Row[] = [];
  const counted: { collection: string; query: Record<string, unknown> }[] = [];
  const verifyRecaptcha = vi.fn(async () => state.recaptcha);
  const submitToInbox = vi.fn(async (submission: Record<string, unknown>) => {
    void submission;
    if (state.inboxFails) throw new Error('Inbox ingest failed: 400 {"echo":"lee@school.org"}');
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

import { POST } from "./route";
import { POST as bvcPOST } from "../better-vice-club-education/route";

const V1 = {
  formType: "learn-witus-v1",
  name: " Lee <Teacher> ",
  email: " Lee@School.org ",
  phone: "317-555-0142",
  schoolName: "Riverside Middle School",
  roleInEducation: ["teacher", 7, { bad: true }],
  gradesWorking: ["6th"],
  subjectInterests: [],
  topicInterests: [],
  additionalQuestions: "Do the lessons fit a 45-minute block?",
};

const PERSONAL = [
  "lee@school.org",
  "Lee@School.org",
  "Lee Teacher",
  "317-555-0142",
  "Riverside Middle",
  "45-minute block",
  "198.51.100.77",
  "vitest-agent",
];

function post(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/education", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "198.51.100.77",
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

function expectNoPersonalDataLogged() {
  const logRows = inserted.filter((row) => row.collection !== "education_submissions");
  const systemCalls = [...logInfo.mock.calls, ...logWarning.mock.calls, ...logError.mock.calls];
  for (const [, , options] of systemCalls) expect(options ?? {}).not.toHaveProperty("request");
  const logged = JSON.stringify([logRows, systemCalls, consoleCalls]);
  for (const personal of PERSONAL) expect(logged).not.toContain(personal);
}

function submissionRow(): Record<string, unknown> | undefined {
  return inserted.find((row) => row.collection === "education_submissions")?.doc;
}

describe("POST /api/education", () => {
  it("stores and mirrors the cleaned values, keeping only string list items", async () => {
    const response = await POST(post(V1));
    expect(response.status).toBe(200);
    expect((await response.json()).message).not.toMatch(/[–—!]/);
    expect(submissionRow()).toMatchObject({
      name: "Lee Teacher",
      email: "lee@school.org",
      roleInEducation: ["teacher"],
      formType: "learn-witus-v1",
      ipAddress: "198.51.100.77",
    });
    expect(submitToInbox.mock.calls[0][0]).toMatchObject({
      form_type: "learn-witus-v1",
      submitter_email: "lee@school.org",
      submitter_name: "Lee Teacher",
    });
  });

  it("rejects an address the Inbox would refuse, before storing or sending", async () => {
    const response = await POST(post({ ...V1, email: "lee@school.o" }));
    expect(response.status).toBe(400);
    expect(Object.keys((await response.json()).errors)).toEqual(["email"]);
    expect(submitToInbox).not.toHaveBeenCalled();
    expect(submissionRow()).toBeUndefined();
  });

  it("answers 400, not a crash, for fields that are not strings", async () => {
    const response = await POST(post({ ...V1, name: ["Lee"], phone: { n: 1 }, schoolName: 42 }));
    expect(response.status).toBe(400);
    expect(Object.keys((await response.json()).errors).sort()).toEqual(["name", "schoolName"]);
  });

  it("answers 400 for a body that is not JSON or not an object", async () => {
    for (const body of ["{not json", JSON.stringify([V1]), "null", "42"]) {
      expect((await POST(post(body))).status).toBe(400);
    }
    expect(submitToInbox).not.toHaveBeenCalled();
  });

  it("checks a reCAPTCHA token when the page sends one, and only a string", async () => {
    state.recaptcha = { ok: false, reason: "low-score", score: 0.1 };
    const rejected = await POST(post({ ...V1, token: "page-token" }));
    expect(rejected.status).toBe(403);
    expect(verifyRecaptcha).toHaveBeenCalledWith("page-token", "submit");
    verifyRecaptcha.mockClear();
    await POST(post({ ...V1, token: { forged: true } }));
    expect(verifyRecaptcha).not.toHaveBeenCalled();
  });

  it("rate limits on education_submissions, not on the log", async () => {
    state.count = 3;
    const response = await POST(post(V1));
    expect(response.status).toBe(429);
    expect(counted.length).toBeGreaterThan(0);
    for (const call of counted) expect(call.collection).toBe("education_submissions");
    expect(submitToInbox).not.toHaveBeenCalled();
  });

  it("logs no personal data on any path", async () => {
    await POST(post(V1));
    await POST(post({ ...V1, email: "lee@school.o" }));
    state.inboxFails = true;
    await POST(post(V1));
    state.inboxFails = false;
    state.count = 3;
    await POST(post(V1));
    const logRows = inserted.filter((row) => row.collection === "education_logs");
    expect(logRows.length).toBe(4);
    for (const row of logRows) {
      expect(row.doc).not.toHaveProperty("email");
      expect(row.doc).not.toHaveProperty("ipAddress");
      expect(row.doc).not.toHaveProperty("userAgent");
    }
    expect(logError.mock.calls.at(-1)?.[2]).toEqual({
      metadata: { formType: "learn-witus-v1", httpStatus: null, failure: "unknown" },
    });
    expectNoPersonalDataLogged();
  });
});

describe("POST /api/better-vice-club-education", () => {
  it("is the same handler", () => {
    expect(bvcPOST).toBe(POST);
  });
});
