import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * The client-portal API checks the portal session on every route that reads or changes a
 * project. Before this, `respond` imported the session check and never called it (anyone with a
 * projectId could approve, decline or ask for a revision, and each one emailed BAM), `analytics`
 * had no check at all, `authenticate` compared codes with `!==` (no code opened a project with no
 * code), and the session cookie's path was the page's, so the browser never sent it to the API.
 * A public project (requirePassword off) still needs no session.
 *
 * Fake database, fake email and fake analytics only. The secret, codes and IPs below are made-up
 * test values.
 */

interface Doc {
  [key: string]: unknown;
}

const { state, writes, sessions, attempts, email, analytics } = vi.hoisted(() => {
  process.env.JWT_SECRET = "test-only-portal-secret-not-real";
  const state = { project: null as Doc | null };
  const writes: { collection: string; filter: Doc; update: Doc }[] = [];
  const sessions: Doc[] = [];
  const attempts: Doc[] = [];
  const email = { sendApprovalNotificationEmail: vi.fn(async (...args: unknown[]) => args.length > 0) };
  const analytics = {
    trackPortalView: vi.fn(async (projectId: string) => void projectId),
    trackSectionView: vi.fn(async (...args: unknown[]) => void args),
    trackTimeSpent: vi.fn(async (...args: unknown[]) => void args),
    trackMediaView: vi.fn(async (...args: unknown[]) => void args),
    trackMediaDownload: vi.fn(async (...args: unknown[]) => void args),
    trackProposalResponse: vi.fn(async (...args: unknown[]) => void args),
  };
  return { state, writes, sessions, attempts, email, analytics };
});

let nextId = 0;

function matches(doc: Doc, filter: Doc): boolean {
  for (const [key, value] of Object.entries(filter)) {
    if (value && typeof value === "object" && !(value instanceof Date)) {
      const op = value as { $gte?: Date; $gt?: Date };
      const field = doc[key] as Date;
      if (op.$gte && !(field >= op.$gte)) return false;
      if (op.$gt && !(field > op.$gt)) return false;
    } else if (doc[key] !== value) {
      return false;
    }
  }
  return true;
}

vi.mock("@/lib/email/email-service", () => email);
vi.mock("@/lib/analytics/portal-analytics", () => ({
  ...analytics,
  PortalEventType: {
    PROPOSAL_SECTION_VIEWED: "proposal_section_viewed",
    PROPOSAL_TIME_SPENT: "proposal_time_spent",
    MEDIA_VIEWED: "media_viewed",
    MEDIA_DOWNLOADED: "media_downloaded",
  },
}));
vi.mock("@/lib/db/mongodb", () => ({
  default: Promise.resolve({
    db: () => ({
      collection: (name: string) => ({
        findOne: async (query: Doc) => {
          if (name === "client_projects") {
            return state.project && query.projectId === state.project.projectId ? structuredClone(state.project) : null;
          }
          if (name === "client_sessions") return sessions.find((s) => matches(s, query)) ?? null;
          throw new Error(`unexpected findOne on ${name}`);
        },
        updateOne: async (filter: Doc, update: Doc) => {
          writes.push({ collection: name, filter, update });
          return { matchedCount: 1 };
        },
        insertOne: async (doc: Doc) => {
          // Like the driver, give the inserted document an _id.
          const insertedId = (nextId += 1);
          doc._id = insertedId;
          if (name === "client_sessions") sessions.push(doc);
          else if (name === "access_attempts") attempts.push(doc);
          else throw new Error(`unexpected insertOne on ${name}`);
          return { acknowledged: true, insertedId };
        },
        deleteOne: async (filter: Doc) => {
          if (name !== "access_attempts") throw new Error(`unexpected deleteOne on ${name}`);
          const index = attempts.findIndex((a) => a._id === filter._id);
          if (index >= 0) attempts.splice(index, 1);
          return { deletedCount: index >= 0 ? 1 : 0 };
        },
        countDocuments: async (filter: Doc) => {
          if (name !== "access_attempts") throw new Error(`unexpected countDocuments on ${name}`);
          return attempts.filter((a) => matches(a, filter)).length;
        },
      }),
    }),
  }),
}));

import { GET as getProject } from "@/app/api/client-portal/[projectId]/route";
import { POST as authenticate } from "@/app/api/client-portal/[projectId]/authenticate/route";
import { POST as respond } from "@/app/api/client-portal/[projectId]/respond/route";
import { POST as track } from "@/app/api/client-portal/[projectId]/analytics/route";
import { PORTAL_COOKIE_PATH, portalSessionCookieName } from "@/lib/client-portal/access";
import { generateClientToken } from "@/lib/auth/client-auth";
import { accessCodeTag } from "@/lib/access/access-code";
import jwt from "jsonwebtoken";
import { MAX_FAILURES_PER_IP } from "@/lib/access/guess-limit";

const PROJECT_ID = "sam-client-1765300000000";
const CODE = "harbor-lights-42";
const IP = "198.51.100.7";
const COOKIE = portalSessionCookieName(PROJECT_ID);

function project(overrides: Doc = {}, settings: Doc = {}): Doc {
  return {
    projectId: PROJECT_ID,
    type: "proposal",
    clientName: "Sam Client",
    clientEmail: "sam@example.test",
    projectName: "Spring Campaign",
    serviceCategory: "photography",
    media: [{ id: "m1", originalUrl: "https://media.example.test/m1.jpg" }],
    proposal: { coverLetter: { title: "Cover Letter", content: "Dear Sam", order: 0 } },
    accessCode: CODE,
    status: "sent",
    statusHistory: [],
    settings: { requirePassword: true, allowApproval: true, ...settings },
    ...overrides,
  };
}

const params = { params: Promise.resolve({ projectId: PROJECT_ID }) };

function request(path: string, init: { method?: string; body?: unknown; cookie?: string; ip?: string } = {}) {
  const headers: Record<string, string> = { "content-type": "application/json", "x-forwarded-for": init.ip ?? IP };
  if (init.cookie !== undefined) headers.cookie = `${COOKIE}=${init.cookie}`;
  return new NextRequest(`http://localhost${path}`, {
    method: init.method ?? "POST",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

const base = `/api/client-portal/${PROJECT_ID}`;
const load = (cookie?: string) => getProject(request(base, { method: "GET", cookie }), params);
const unlock = (body: unknown, ip?: string) => authenticate(request(`${base}/authenticate`, { body, ip }), params);
const answer = (body: unknown, cookie?: string, ip?: string) => respond(request(`${base}/respond`, { body, cookie, ip }), params);
const event = (body: unknown, cookie?: string) => track(request(`${base}/analytics`, { body, cookie }), params);

/** Signs in the way the page does and returns the session cookie's value. */
async function signIn(): Promise<string> {
  const response = await unlock({ accessCode: CODE });
  expect(response.status).toBe(200);
  const cookie = response.cookies.get(COOKIE);
  expect(cookie?.value).toBeTruthy();
  return cookie!.value;
}

const projectWrites = () => writes.filter((w) => w.collection === "client_projects");
const trackCalls = () =>
  Object.values(analytics).reduce((sum, fn) => sum + fn.mock.calls.length, 0);

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  state.project = project();
  writes.length = 0;
  sessions.length = 0;
  attempts.length = 0;
  email.sendApprovalNotificationEmail.mockClear();
  for (const fn of Object.values(analytics)) fn.mockClear();
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

function expectNothingWrittenOrSent() {
  expect(projectWrites()).toEqual([]);
  expect(email.sendApprovalNotificationEmail).not.toHaveBeenCalled();
  expect(trackCalls()).toBe(0);
}

describe("protected project: no session, no access", () => {
  it("respond without a session gets 401 and writes or sends nothing", async () => {
    const response = await answer({ status: "approved", note: "Looks good" });
    expect(response.status).toBe(401);
    expectNothingWrittenOrSent();
  });

  it("respond with a forged token gets 401, writes nothing, and clears the cookie", async () => {
    const response = await answer({ status: "approved" }, "not-a-real-token");
    expect(response.status).toBe(401);
    expectNothingWrittenOrSent();
    expect(response.cookies.get(COOKIE)?.value).toBe("");
  });

  it("respond with a token for another project gets 401", async () => {
    sessions.push({ sessionId: "s-other", projectId: "other-project", expiresAt: new Date(Date.now() + 60_000) });
    const token = generateClientToken("other-project", "s-other", accessCodeTag(CODE));
    expect((await answer({ status: "approved" }, token)).status).toBe(401);
    expectNothingWrittenOrSent();
  });

  it("respond with an expired session gets 401", async () => {
    sessions.push({ sessionId: "s-old", projectId: PROJECT_ID, expiresAt: new Date(Date.now() - 1000) });
    const token = generateClientToken(PROJECT_ID, "s-old", accessCodeTag(CODE));
    expect((await answer({ status: "approved" }, token)).status).toBe(401);
    expectNothingWrittenOrSent();
  });

  it("analytics without a session gets 401 and records nothing", async () => {
    const response = await event({ event: "proposal_section_viewed", properties: { sectionId: "pricing" } });
    expect(response.status).toBe(401);
    expectNothingWrittenOrSent();
  });

  it("the project route without a session gets 401 with only the code form's fields", async () => {
    const response = await load();
    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.authenticated).toBe(false);
    expect(data.project).toEqual({
      projectId: PROJECT_ID,
      projectName: "Spring Campaign",
      clientName: "Sam Client",
      type: "proposal",
      serviceCategory: "photography",
      settings: { requirePassword: true },
    });
    expectNothingWrittenOrSent();
  });
});

describe("protected project: a valid session works, following the page's flow", () => {
  it("sets a session cookie the API routes receive", async () => {
    const response = await unlock({ accessCode: CODE });
    expect(response.status).toBe(200);
    const cookie = response.cookies.get(COOKIE);
    expect(cookie).toMatchObject({ path: PORTAL_COOKIE_PATH, httpOnly: true, sameSite: "lax" });
    // The browser sends a cookie only to paths under its own; the old path was /portal/[id].
    for (const route of [base, `${base}/respond`, `${base}/analytics`]) {
      expect(route.startsWith(`${cookie!.path}/`)).toBe(true);
    }
    const data = await response.json();
    expect(data.project).not.toHaveProperty("accessCode");
    expect(data.project.proposal).toBeTruthy();
  });

  it("loads the whole project with the session, without the access code", async () => {
    const token = await signIn();
    const response = await load(token);
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.authenticated).toBe(true);
    expect(data.project.media).toHaveLength(1);
    expect(data.project).not.toHaveProperty("accessCode");
  });

  it("records the response and emails BAM", async () => {
    const token = await signIn();
    writes.length = 0;
    const response = await answer({ status: "approved", note: "  Ship it  " }, token);
    expect(response.status).toBe(200);
    expect(projectWrites()).toHaveLength(1);
    expect(projectWrites()[0].update).toMatchObject({ $set: { status: "approved" } });
    expect(email.sendApprovalNotificationEmail).toHaveBeenCalledWith("Spring Campaign", "Sam Client", "approved", "Ship it");
    expect(analytics.trackProposalResponse).toHaveBeenCalledWith(PROJECT_ID, "approved");
  });

  it("records an analytics event", async () => {
    const token = await signIn();
    const response = await event({ event: "proposal_section_viewed", properties: { sectionId: "pricing" } }, token);
    expect(response.status).toBe(200);
    expect(analytics.trackSectionView).toHaveBeenCalledWith(PROJECT_ID, "pricing");
  });

  it("still refuses a response when the project does not allow approval", async () => {
    state.project = project({}, { allowApproval: false });
    const token = await signIn();
    writes.length = 0;
    expect((await answer({ status: "approved" }, token)).status).toBe(403);
    expect(projectWrites()).toEqual([]);
    expect(email.sendApprovalNotificationEmail).not.toHaveBeenCalled();
  });

  it("rejects an unknown status and a bad body", async () => {
    const token = await signIn();
    writes.length = 0;
    expect((await answer({ status: "draft" }, token)).status).toBe(400);
    expect((await answer("nope", token)).status).toBe(400);
    expect(projectWrites()).toEqual([]);
  });
});

describe("POST /authenticate", () => {
  it("refuses no code against a project with no stored code", async () => {
    state.project = project({ accessCode: undefined });
    for (const body of [{}, { accessCode: "" }, { accessCode: null }, "not an object"]) {
      const response = await unlock(body);
      expect(response.status).toBe(401);
      expect(response.cookies.get(COOKIE)).toBeUndefined();
    }
    expect(sessions).toEqual([]);
  });

  it("refuses a wrong code, a non-string code and an empty code against an empty stored code", async () => {
    expect((await unlock({ accessCode: "harbor-lights-41" })).status).toBe(401);
    expect((await unlock({ accessCode: ["harbor-lights-42"] })).status).toBe(401);
    state.project = project({ accessCode: "" });
    expect((await unlock({ accessCode: "" })).status).toBe(401);
    expect(sessions).toEqual([]);
  });

  it("refuses an expired project, even with the right code", async () => {
    state.project = project({ expiresAt: new Date(Date.now() - 1000) });
    expect((await unlock({ accessCode: CODE })).status).toBe(410);
    expect(sessions).toEqual([]);
  });

  it("answers 404 for an unknown project", async () => {
    state.project = null;
    expect((await unlock({ accessCode: CODE })).status).toBe(404);
  });

  it("stores a hash of the IP on the session, never the address", async () => {
    await signIn();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).not.toHaveProperty("ipAddress");
    expect(sessions[0].ipHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(sessions[0])).not.toContain(IP);
  });

  it("stores no token, email or code on the session row, and none in the token", async () => {
    const token = await signIn();
    expect(Object.keys(sessions[0]).sort()).toEqual(["_id", "createdAt", "expiresAt", "ipHash", "projectId", "sessionId"]);
    const row = JSON.stringify(sessions[0]);
    for (const secret of [token, "sam@example.test", CODE]) expect(row).not.toContain(secret);
    const payload = jwt.decode(token) as Record<string, unknown>;
    expect(JSON.stringify(payload)).not.toContain("sam@example.test");
    expect(JSON.stringify(payload)).not.toContain(CODE);
  });

  it("limits wrong codes: the 11th from one IP gets 429, and so does the right code after it", async () => {
    for (let i = 0; i < MAX_FAILURES_PER_IP; i++) {
      expect((await unlock({ accessCode: `wrong-code-${i}` })).status).toBe(401);
    }
    const limited = await unlock({ accessCode: "wrong-code-x" });
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: "Too many tries. Wait 15 minutes, then try again." });
    expect((await unlock({ accessCode: CODE })).status).toBe(429);
    expect(sessions).toEqual([]);
    // Another IP is not held back by this one's failures, and its success clears nothing.
    expect((await unlock({ accessCode: CODE }, "203.0.113.9")).status).toBe(200);
    expect((await unlock({ accessCode: CODE })).status).toBe(429);
  });

  it("counts forged session tokens toward the same limit", async () => {
    for (let i = 0; i < MAX_FAILURES_PER_IP; i++) {
      expect((await answer({ status: "approved" }, `forged-${i}`)).status).toBe(401);
    }
    expect((await unlock({ accessCode: CODE })).status).toBe(429);
    expect((await answer({ status: "approved" }, "forged-x")).status).toBe(429);
    expectNothingWrittenOrSent();
  });

  it("does not count a request with no cookie as a guess", async () => {
    for (let i = 0; i < MAX_FAILURES_PER_IP + 2; i++) expect((await load()).status).toBe(401);
    expect(attempts).toEqual([]);
    expect((await unlock({ accessCode: CODE })).status).toBe(200);
  });
});

describe("session forgery and reuse", () => {
  const unsigned = (payload: Doc) =>
    `${Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url")}.${Buffer.from(
      JSON.stringify(payload)
    ).toString("base64url")}.`;

  /** Signs in, then forgets what signing in wrote (the Sent to Viewed move, the view event). */
  async function signInQuietly(): Promise<string> {
    const token = await signIn();
    writes.length = 0;
    for (const fn of Object.values(analytics)) fn.mockClear();
    return token;
  }

  it("ends a session when the code changes, even if its row was not deleted", async () => {
    // A session started with the old code can outlive the admin route's deleteMany: an
    // /authenticate that read the old code before the change writes its row after it.
    const token = await signInQuietly();
    state.project = project({ accessCode: "a-brand-new-code" });
    expect((await load(token)).status).toBe(401);
    expect((await answer({ status: "approved" }, token)).status).toBe(401);
    expectNothingWrittenOrSent();
    // The new code opens it again.
    expect((await unlock({ accessCode: "a-brand-new-code" })).status).toBe(200);
  });

  it("refuses every session once the code is removed", async () => {
    const token = await signInQuietly();
    state.project = project({ accessCode: undefined });
    expect((await answer({ status: "approved" }, token)).status).toBe(401);
    expectNothingWrittenOrSent();
  });

  it("refuses an unsigned (alg none) token for a real session", async () => {
    sessions.push({ sessionId: "s-none", projectId: PROJECT_ID, expiresAt: new Date(Date.now() + 60_000) });
    const token = unsigned({ projectId: PROJECT_ID, sessionId: "s-none", codeTag: accessCodeTag(CODE) });
    expect((await answer({ status: "approved" }, token)).status).toBe(401);
    expectNothingWrittenOrSent();
  });

  it("refuses a token signed with another secret", async () => {
    sessions.push({ sessionId: "s-forged", projectId: PROJECT_ID, expiresAt: new Date(Date.now() + 60_000) });
    const token = jwt.sign({ projectId: PROJECT_ID, sessionId: "s-forged", codeTag: accessCodeTag(CODE) }, "not-the-server-secret");
    expect((await answer({ status: "approved" }, token)).status).toBe(401);
    expectNothingWrittenOrSent();
  });

  it("refuses a token whose session row belongs to another project", async () => {
    sessions.push({ sessionId: "s-mixed", projectId: "other-project", expiresAt: new Date(Date.now() + 60_000) });
    const token = generateClientToken(PROJECT_ID, "s-mixed", accessCodeTag(CODE));
    expect((await answer({ status: "approved" }, token)).status).toBe(401);
    expectNothingWrittenOrSent();
  });

  it("refuses a token past its own expiry even when the row is still live", async () => {
    sessions.push({ sessionId: "s-stale", projectId: PROJECT_ID, expiresAt: new Date(Date.now() + 60_000) });
    const token = jwt.sign(
      { projectId: PROJECT_ID, sessionId: "s-stale", codeTag: accessCodeTag(CODE), exp: Math.floor(Date.now() / 1000) - 10 },
      process.env.JWT_SECRET as string
    );
    expect((await answer({ status: "approved" }, token)).status).toBe(401);
    expectNothingWrittenOrSent();
  });
});

describe("public project (requirePassword off) needs no session", () => {
  beforeEach(() => {
    state.project = project({ accessCode: undefined }, { requirePassword: false });
  });

  it("loads the whole project and marks it viewed", async () => {
    const response = await load();
    expect(response.status).toBe(200);
    expect((await response.json()).authenticated).toBe(true);
    expect(projectWrites()[0].update).toMatchObject({ $set: { status: "viewed" } });
  });

  it("takes a response", async () => {
    expect((await answer({ status: "revised", note: "Shorter please" })).status).toBe(200);
    expect(email.sendApprovalNotificationEmail).toHaveBeenCalledTimes(1);
  });
});

describe("analytics needs a project that exists", () => {
  it("answers 404 for an unknown projectId and records nothing", async () => {
    state.project = null;
    const response = await event({ event: "media_viewed", properties: { mediaId: "m1", mediaType: "image" } });
    expect(response.status).toBe(404);
    expect(trackCalls()).toBe(0);
  });

  it("answers 410 for an expired project", async () => {
    state.project = project({ expiresAt: new Date(Date.now() - 1000) }, { requirePassword: false });
    expect((await event({ event: "media_viewed", properties: { mediaId: "m1" } })).status).toBe(410);
    expect(trackCalls()).toBe(0);
  });
});
