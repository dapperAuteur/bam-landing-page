import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * POST /api/guest-speaker, held to the standard of the other public forms: the WitUS Inbox's
 * email check (it had none at all), cleaned values, a 400 for a body that is not an object, no
 * personal data in `guest_speaker_logs` or the console, and a rate limit that counts
 * `guest_speaker_submissions` (which now keeps the IP address it needs) instead of the log.
 */

interface Row {
  collection: string;
  doc: Record<string, unknown>;
}

const { state, inserted, counted, verifyRecaptcha, submitToInbox, logError } = vi.hoisted(() => {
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
    if (state.inboxFails) throw new Error('Inbox ingest failed: 400 {"echo":"jo@station.tv"}');
    return { ok: true, id: "inbox-1" };
  });
  const logError = vi.fn(async (...args: unknown[]) => {
    void args;
    return null;
  });
  return { state, inserted, counted, verifyRecaptcha, submitToInbox, logError };
});

vi.mock("@/lib/recaptcha/verify", () => ({ verifyRecaptcha }));
vi.mock("@/lib/inbox/signedFetch", () => ({ submitToInbox }));
vi.mock("@/lib/logging/logger", () => ({
  LogContext: { SYSTEM: "system" },
  Logger: { info: vi.fn(), warning: vi.fn(), error: logError },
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

const VALID = {
  name: " Jo <Anchor> ",
  email: " Jo@Station.tv ",
  profession: "Sports anchor",
  expertise: "Live studio shows",
  availability: "Tuesdays",
  message: "Happy to talk about my first year on air.",
  recaptchaToken: "test-token",
};

const PERSONAL = ["jo@station.tv", "Jo@Station.tv", "Jo Anchor", "first year on air", "198.51.100.5", "vitest-agent"];

function post(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/guest-speaker", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "198.51.100.5",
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
  for (const mock of [verifyRecaptcha, submitToInbox, logError]) mock.mockClear();
  for (const method of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      consoleCalls.push(args);
    });
  }
});

function expectNoPersonalDataLogged() {
  const logRows = inserted.filter((row) => row.collection === "guest_speaker_logs");
  const logged = JSON.stringify([logRows, logError.mock.calls, consoleCalls]);
  for (const personal of PERSONAL) expect(logged).not.toContain(personal);
}

function submissionRow(): Record<string, unknown> | undefined {
  return inserted.find((row) => row.collection === "guest_speaker_submissions")?.doc;
}

describe("POST /api/guest-speaker", () => {
  it("stores and mirrors the cleaned values, with the IP address on the submission row only", async () => {
    const response = await POST(post(VALID));
    expect(response.status).toBe(200);
    expect((await response.json()).message).not.toMatch(/[–—!]/);
    expect(submissionRow()).toMatchObject({ name: "Jo Anchor", email: "jo@station.tv", ipAddress: "198.51.100.5" });
    expect(submitToInbox.mock.calls[0][0]).toMatchObject({
      form_type: "guest-speaker",
      submitter_email: "jo@station.tv",
      submitter_name: "Jo Anchor",
    });
  });

  it("rejects an address the Inbox would refuse (it had no email check)", async () => {
    for (const email of ["jo@station.t", "not-an-email"]) {
      const response = await POST(post({ ...VALID, email }));
      expect(response.status).toBe(400);
      const json = await response.json();
      expect(Object.keys(json.errors)).toEqual(["email"]);
      expect(json.message).toBe("Please enter a valid email address.");
    }
    expect(submitToInbox).not.toHaveBeenCalled();
    expect(submissionRow()).toBeUndefined();
  });

  it("answers 400, not a crash, for a field that is not a string or a body that is not an object", async () => {
    expect((await POST(post({ ...VALID, name: { first: "Jo" } }))).status).toBe(400);
    for (const body of ["{not json", JSON.stringify([VALID]), "null"]) {
      expect((await POST(post(body))).status).toBe(400);
    }
    expect(submitToInbox).not.toHaveBeenCalled();
  });

  it("rate limits on guest_speaker_submissions by IP and the cleaned email", async () => {
    state.count = 3;
    const response = await POST(post(VALID));
    expect(response.status).toBe(429);
    for (const call of counted) expect(call.collection).toBe("guest_speaker_submissions");
    expect(counted.some((call) => call.query.ipAddress === "198.51.100.5")).toBe(true);
    expect(submitToInbox).not.toHaveBeenCalled();
  });

  it("logs no personal data on any path", async () => {
    await POST(post(VALID));
    await POST(post({ ...VALID, email: "jo@station.t" }));
    state.inboxFails = true;
    await POST(post(VALID));
    state.inboxFails = false;
    state.count = 3;
    await POST(post(VALID));
    state.count = 0;
    state.recaptcha = { ok: false, reason: "low-score", score: 0.1 };
    await POST(post(VALID));
    const logRows = inserted.filter((row) => row.collection === "guest_speaker_logs");
    expect(logRows.length).toBe(5);
    for (const row of logRows) {
      for (const key of ["name", "email", "ipAddress", "userAgent"]) expect(row.doc).not.toHaveProperty(key);
    }
    expect(logError.mock.calls[0][2]).toEqual({
      metadata: { formType: "guest-speaker", httpStatus: null, failure: "unknown" },
    });
    expectNoPersonalDataLogged();
  });
});
