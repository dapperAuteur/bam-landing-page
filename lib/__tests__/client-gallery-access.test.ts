import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * The client-gallery API checks the gallery's access code on every call that writes, notifies the
 * Inbox, or serves a file. Before this, the viewer proved the code once at /authenticate and every
 * later call carried nothing: anyone with a galleryId and photoId could approve, reject, comment
 * (each one an Inbox send) or download a protected photo, and /authenticate let a request with no
 * code into a gallery with no stored code. A public gallery (requirePassword off) still needs no code.
 *
 * Fake database and fake fetch only. The access code below is a made-up test value.
 */

interface Write {
  collection: string;
  filter: Record<string, unknown>;
  update: Record<string, unknown>;
}

interface Attempt {
  _id?: number;
  kind: string;
  resourceId: string;
  ipHash: string;
  at: Date;
}

const { state, writes, attempts, notifyInbox, fetchMock } = vi.hoisted(() => {
  // The guess limit's IP hash is keyed from this; a made-up test value.
  process.env.JWT_SECRET = "test-only-gallery-secret-not-real";
  // failAttempts: access_attempts writes and counts throw, like a database that is down.
  const state = { gallery: null as Record<string, unknown> | null, failAttempts: false };
  const writes: Write[] = [];
  // access_attempts: the guess limit's failed checks (lib/access/guess-limit.ts).
  const attempts: Attempt[] = [];
  const notifyInbox = vi.fn(async (submission: Record<string, unknown>) => {
    void submission;
  });
  const fetchMock = vi.fn(async (url: string) => {
    void url;
    return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
  });
  return { state, writes, attempts, notifyInbox, fetchMock };
});

let nextAttemptId = 0;

function matchesAttempt(doc: Attempt, filter: Record<string, unknown>): boolean {
  for (const [key, value] of Object.entries(filter)) {
    if (key === "at") {
      if (doc.at < (value as { $gte: Date }).$gte) return false;
    } else if (key !== "_id" && doc[key as keyof Attempt] !== value) {
      return false;
    }
  }
  return true;
}

vi.mock("@/lib/inbox/notifyInbox", () => ({ notifyInbox }));
vi.mock("cloudinary", () => ({
  v2: { config: vi.fn(), url: vi.fn(() => "https://media.example.test/from-cloudinary.jpg") },
}));
vi.mock("@/lib/db/mongodb", () => ({
  default: Promise.resolve({
    db: () => ({
      collection: (name: string) => ({
        findOne: async (query: Record<string, unknown>) => {
          if (name !== "client_galleries" || !state.gallery) return null;
          return query.galleryId === state.gallery.galleryId ? structuredClone(state.gallery) : null;
        },
        countDocuments: async (filter: Record<string, unknown>) => {
          if (name !== "access_attempts") throw new Error(`unexpected countDocuments on ${name}`);
          if (state.failAttempts) throw new Error("access_attempts unavailable");
          return attempts.filter((a) => matchesAttempt(a, filter)).length;
        },
        insertOne: async (doc: Attempt) => {
          if (name !== "access_attempts") throw new Error(`unexpected insertOne on ${name}`);
          if (state.failAttempts) throw new Error("access_attempts unavailable");
          // Like the driver, give the inserted document an _id.
          const insertedId = (nextAttemptId += 1);
          doc._id = insertedId;
          attempts.push(doc);
          return { acknowledged: true, insertedId };
        },
        deleteOne: async (filter: { _id?: number }) => {
          if (name !== "access_attempts") throw new Error(`unexpected deleteOne on ${name}`);
          const index = attempts.findIndex((a) => a._id === filter._id);
          if (index >= 0) attempts.splice(index, 1);
          return { deletedCount: index >= 0 ? 1 : 0 };
        },
        updateOne: async (filter: Record<string, unknown>, update: Record<string, unknown>) => {
          writes.push({ collection: name, filter, update });
          if (name !== "client_galleries") return { matchedCount: 1 };
          const photos = (state.gallery?.photos ?? []) as { id: string }[];
          return { matchedCount: photos.some((p) => p.id === filter["photos.id"]) ? 1 : 0 };
        },
      }),
    }),
  }),
}));

import { ACCESS_CODE_HEADER, accessCodeMatches } from "@/lib/client-gallery/access";
import { MAX_FAILURES_PER_IP, MAX_FAILURES_PER_RESOURCE, hashIp } from "@/lib/access/guess-limit";
import { POST as authenticate } from "@/app/api/client-gallery/[galleryId]/authenticate/route";
import { POST as photoAction } from "@/app/api/client-gallery/[galleryId]/photos/[photoId]/route";
import { POST as download } from "@/app/api/client-gallery/[galleryId]/download/[photoId]/route";
import { POST as downloadAll } from "@/app/api/client-gallery/[galleryId]/download-all/route";
import { GET as getGallery } from "@/app/api/client-gallery/[galleryId]/route";

const GALLERY_ID = "spring-gala-1";
const PHOTO_ID = "photo-1";
const CODE = "harbor-lights-42";

function gallery(overrides: Record<string, unknown> = {}, settings: Record<string, unknown> = {}) {
  return {
    galleryId: GALLERY_ID,
    eventName: "Spring Gala",
    clientName: "Sam Client",
    clientEmail: "sam@example.test",
    eventDate: "2026-05-01",
    accessCode: CODE,
    settings: {
      requirePassword: true,
      allowDownloads: true,
      allowApprovals: true,
      allowFullSize: true,
      allowSocialSharing: false,
      showMetadata: false,
      layout: "grid",
      ...settings,
    },
    photos: [
      {
        id: PHOTO_ID,
        cloudinaryId: "galleries/photo-1",
        originalUrl: "https://media.example.test/photo-1.jpg",
        thumbnailUrl: "https://media.example.test/photo-1-thumb.jpg",
        metadata: { format: "jpg", size: 3 },
        uploadedAt: "2026-05-02",
      },
    ],
    ...overrides,
  };
}

function post(path: string, options: { code?: string; rawCode?: string; body?: unknown; ip?: string } = {}): NextRequest {
  const headers: Record<string, string> = { "content-type": "application/json", "x-forwarded-for": options.ip ?? "198.51.100.7" };
  if (options.code !== undefined) headers[ACCESS_CODE_HEADER] = encodeURIComponent(options.code);
  if (options.rawCode !== undefined) headers[ACCESS_CODE_HEADER] = options.rawCode;
  return new NextRequest(`http://localhost${path}`, {
    method: "POST",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

const photoParams = { params: Promise.resolve({ galleryId: GALLERY_ID, photoId: PHOTO_ID }) };
const galleryParams = { params: Promise.resolve({ galleryId: GALLERY_ID }) };

const act = (body: unknown, code?: string, ip?: string) =>
  photoAction(post(`/api/client-gallery/${GALLERY_ID}/photos/${PHOTO_ID}`, { body, code, ip }), photoParams);
const downloadOne = (code?: string) =>
  download(post(`/api/client-gallery/${GALLERY_ID}/download/${PHOTO_ID}`, { code }), photoParams);
const downloadZip = (code?: string) =>
  downloadAll(post(`/api/client-gallery/${GALLERY_ID}/download-all`, { code }), galleryParams);
const unlock = (body: unknown, ip?: string) =>
  authenticate(post(`/api/client-gallery/${GALLERY_ID}/authenticate`, { body, ip }), galleryParams);

let consoleError: ReturnType<typeof vi.spyOn>;

const galleryWrites = () => writes.filter((w) => w.collection === "client_galleries");

beforeEach(() => {
  state.gallery = gallery();
  state.failAttempts = false;
  writes.length = 0;
  attempts.length = 0;
  notifyInbox.mockClear();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  consoleError.mockRestore();
});

function expectNothingHappened() {
  expect(writes).toEqual([]);
  expect(notifyInbox).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
}

describe("protected gallery: calls without the right code are refused", () => {
  for (const [label, code] of [
    ["no code", undefined],
    ["the wrong code", "harbor-lights-41"],
    ["an empty code", ""],
  ] as const) {
    it(`approve with ${label} gets 401 and writes nothing`, async () => {
      const response = await act({ action: "approve", reviewer: "Sam" }, code);
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "Invalid access code" });
      expectNothingHappened();
    });

    it(`comment with ${label} gets 401 and writes nothing`, async () => {
      const response = await act({ action: "comment", comment: "Love this one" }, code);
      expect(response.status).toBe(401);
      expectNothingHappened();
    });

    it(`download with ${label} gets 401 and serves nothing`, async () => {
      const response = await downloadOne(code);
      expect(response.status).toBe(401);
      expectNothingHappened();
    });

    it(`download-all with ${label} gets 401 and serves nothing`, async () => {
      const response = await downloadZip(code);
      expect(response.status).toBe(401);
      expectNothingHappened();
    });
  }

  it("refuses like and favorite without the code", async () => {
    expect((await act({ action: "like" })).status).toBe(401);
    expect((await act({ action: "favorite", isFavorite: true })).status).toBe(401);
    expectNothingHappened();
  });

  it("refuses every code when requirePassword is on but no code is stored", async () => {
    state.gallery = gallery({ accessCode: undefined });
    expect((await act({ action: "approve" }, "anything")).status).toBe(401);
    expect((await act({ action: "approve" })).status).toBe(401);
    state.gallery = gallery({ accessCode: "" });
    expect((await act({ action: "approve" }, "")).status).toBe(401);
    expect((await downloadOne("")).status).toBe(401);
    expectNothingHappened();
  });

  it("treats a header that does not decode as no code", async () => {
    const response = await photoAction(
      post(`/api/client-gallery/${GALLERY_ID}/photos/${PHOTO_ID}`, { body: { action: "approve" }, rawCode: "%E0%A4%A" }),
      photoParams
    );
    expect(response.status).toBe(401);
    expectNothingHappened();
  });
});

describe("protected gallery: the right code works", () => {
  it("approves, writes the decision and notifies the Inbox", async () => {
    const response = await act({ action: "approve", reviewer: "  Sam  " }, CODE);
    expect(response.status).toBe(200);
    expect(galleryWrites()).toHaveLength(1);
    expect(galleryWrites()[0].update).toMatchObject({
      $set: { "photos.$.approvalStatus": "approved", "photos.$.approvedBy": "Sam" },
    });
    expect(notifyInbox).toHaveBeenCalledTimes(1);
    expect(notifyInbox.mock.calls[0][0]).toMatchObject({
      form_type: "gallery-approval",
      submitter_name: "Sam",
      submitter_email: "sam@example.test",
      payload: { galleryId: GALLERY_ID, photoId: PHOTO_ID, eventName: "Spring Gala", decision: "approved" },
    });
  });

  it("saves a trimmed comment and notifies the Inbox", async () => {
    const response = await act({ action: "comment", comment: "  Love this one  " }, CODE);
    expect(response.status).toBe(200);
    const pushed = (galleryWrites()[0].update.$push as Record<string, { text: string }>)["photos.$.comments"];
    expect(pushed.text).toBe("Love this one");
    expect(notifyInbox.mock.calls[0][0]).toMatchObject({ form_type: "gallery-comment", payload: { comment: "Love this one" } });
  });

  it("downloads one photo and records it for the rate limit", async () => {
    const response = await downloadOne(CODE);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toContain("attachment");
    expect(fetchMock).toHaveBeenCalled();
    expect(writes.filter((w) => w.collection === "gallery_access")).toHaveLength(1);
  });

  it("downloads the whole gallery as a zip", async () => {
    const response = await downloadZip(CODE);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/zip");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("accepts a code with characters a raw header could not carry", async () => {
    const code = "café 東京 harbor";
    state.gallery = gallery({ accessCode: code });
    expect((await act({ action: "like" }, code)).status).toBe(200);
  });

  it("still refuses downloads when the gallery does not allow them", async () => {
    state.gallery = gallery({}, { allowDownloads: false });
    expect((await downloadOne(CODE)).status).toBe(403);
    expect((await downloadZip(CODE)).status).toBe(403);
    expectNothingHappened();
  });
});

describe("public gallery (requirePassword off) needs no code", () => {
  beforeEach(() => {
    state.gallery = gallery({}, { requirePassword: false });
  });

  it("approves without a code", async () => {
    const response = await act({ action: "approve" });
    expect(response.status).toBe(200);
    expect(galleryWrites()).toHaveLength(1);
    expect(notifyInbox).toHaveBeenCalledTimes(1);
  });

  it("comments without a code", async () => {
    expect((await act({ action: "comment", comment: "Nice" })).status).toBe(200);
  });

  it("downloads without a code, also when no code is stored", async () => {
    state.gallery = gallery({ accessCode: undefined }, { requirePassword: false });
    expect((await downloadOne()).status).toBe(200);
    expect((await downloadZip()).status).toBe(200);
  });
});

describe("expired gallery gets 410", () => {
  beforeEach(() => {
    state.gallery = gallery({ expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000) });
  });

  it("refuses photo actions and downloads even with the right code", async () => {
    expect((await act({ action: "approve" }, CODE)).status).toBe(410);
    expect((await act({ action: "comment", comment: "Hi" }, CODE)).status).toBe(410);
    expect((await downloadOne(CODE)).status).toBe(410);
    expect((await downloadZip(CODE)).status).toBe(410);
    expectNothingHappened();
  });

  it("refuses authenticate with the right code", async () => {
    const response = await unlock({ accessCode: CODE });
    expect(response.status).toBe(410);
  });

  it("refuses a public gallery too", async () => {
    state.gallery = gallery({ expiresAt: new Date(Date.now() - 1000) }, { requirePassword: false });
    expect((await act({ action: "approve" })).status).toBe(410);
    expectNothingHappened();
  });
});

describe("unknown gallery gets 404", () => {
  it("on photo actions and downloads", async () => {
    state.gallery = null;
    expect((await act({ action: "approve" }, CODE)).status).toBe(404);
    expect((await downloadOne(CODE)).status).toBe(404);
    expectNothingHappened();
  });
});

describe("POST /authenticate", () => {
  it("refuses no code against a gallery with no stored code", async () => {
    state.gallery = gallery({ accessCode: undefined });
    const response = await unlock({});
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Invalid access code" });
  });

  it("refuses an empty code against an empty stored code", async () => {
    state.gallery = gallery({ accessCode: "" });
    expect((await unlock({ accessCode: "" })).status).toBe(401);
  });

  it("refuses a non-string code", async () => {
    state.gallery = gallery({ accessCode: "42" });
    expect((await unlock({ accessCode: 42 })).status).toBe(401);
    expect((await unlock({ accessCode: ["42"] })).status).toBe(401);
  });

  it("refuses the wrong code and an unreadable body", async () => {
    expect((await unlock({ accessCode: "harbor-lights-41" })).status).toBe(401);
    expect((await unlock("not an object")).status).toBe(401);
  });

  it("returns the gallery with its photos for the right code", async () => {
    const response = await unlock({ accessCode: CODE });
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.gallery.photos).toHaveLength(1);
    expect(data.gallery).not.toHaveProperty("accessCode");
  });
});

describe("photo actions validate their input", () => {
  it("rejects a comment that is missing, not a string, or blank", async () => {
    for (const comment of [undefined, 42, { text: "hi" }, "   "]) {
      const response = await act({ action: "comment", comment }, CODE);
      expect(response.status).toBe(400);
    }
    expectNothingHappened();
  });

  it("caps a saved comment at 2000 characters", async () => {
    const response = await act({ action: "comment", comment: "a".repeat(5000) }, CODE);
    expect(response.status).toBe(200);
    const pushed = (galleryWrites()[0].update.$push as Record<string, { text: string }>)["photos.$.comments"];
    expect(pushed.text).toHaveLength(2000);
  });

  it("stores isFavorite as a boolean", async () => {
    await act({ action: "favorite", isFavorite: "yes" }, CODE);
    await act({ action: "favorite", isFavorite: true }, CODE);
    const values = galleryWrites().map((w) => (w.update.$set as Record<string, unknown>)["photos.$.isFavorite"]);
    expect(values).toEqual([false, true]);
  });

  it("returns 400 for an unknown action and writes nothing", async () => {
    const response = await act({ action: "delete-everything" }, CODE);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Unknown action" });
    expectNothingHappened();
  });

  it("returns 404 for a photo that is not in the gallery", async () => {
    const response = await photoAction(
      post(`/api/client-gallery/${GALLERY_ID}/photos/nope`, { body: { action: "like" }, code: CODE }),
      { params: Promise.resolve({ galleryId: GALLERY_ID, photoId: "nope" }) }
    );
    expect(response.status).toBe(404);
  });
});

describe("accessCodeMatches", () => {
  it("matches only equal non-empty strings", () => {
    expect(accessCodeMatches(CODE, CODE)).toBe(true);
    expect(accessCodeMatches(CODE, `${CODE} `)).toBe(false);
    expect(accessCodeMatches(CODE, "harbor")).toBe(false);
    expect(accessCodeMatches(undefined, undefined)).toBe(false);
    expect(accessCodeMatches("", "")).toBe(false);
    expect(accessCodeMatches("  ", "  ")).toBe(false);
    expect(accessCodeMatches(null, null)).toBe(false);
    expect(accessCodeMatches(42, 42)).toBe(false);
  });
});

describe("guess limit on access codes", () => {
  const PER_IP_MESSAGE = "Too many tries. Wait 15 minutes, then try again.";
  const PER_RESOURCE_MESSAGE = "Too many tries on this link. Wait an hour, then try again.";
  const start = new Date("2026-12-09T12:00:00Z");
  const minutes = (n: number) => new Date(start.getTime() + n * 60 * 1000);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(start);
  });

  async function failFromOneIp(count: number, ip = "198.51.100.7") {
    for (let i = 0; i < count; i++) {
      expect((await unlock({ accessCode: `wrong-guess-${i}` }, ip)).status).toBe(401);
    }
  }

  it("answers the 11th wrong code from one IP within 15 minutes with 429", async () => {
    await failFromOneIp(MAX_FAILURES_PER_IP);
    const response = await unlock({ accessCode: "wrong-guess-x" });
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("900");
    expect(await response.json()).toEqual({ error: PER_IP_MESSAGE });
  });

  it("answers the right code with 429 after the limit, until the window passes", async () => {
    await failFromOneIp(MAX_FAILURES_PER_IP);
    expect((await unlock({ accessCode: CODE })).status).toBe(429);
    expect((await act({ action: "like" }, CODE)).status).toBe(429);
    expect(galleryWrites()).toEqual([]);

    vi.setSystemTime(minutes(14));
    expect((await unlock({ accessCode: CODE })).status).toBe(429);

    // The window filter alone lets the IP back in; the fake store has no TTL index.
    vi.setSystemTime(minutes(15.1));
    expect((await unlock({ accessCode: CODE })).status).toBe(200);
  });

  it("counts wrong codes sent to the per-call routes, not only to /authenticate", async () => {
    for (let i = 0; i < MAX_FAILURES_PER_IP; i++) {
      expect((await act({ action: "like" }, `wrong-guess-${i}`)).status).toBe(401);
    }
    expect((await unlock({ accessCode: CODE })).status).toBe(429);
    expect((await downloadOne(CODE)).status).toBe(429);
    expectNothingHappened();
  });

  it("does not count a call with no code at all", async () => {
    for (let i = 0; i < MAX_FAILURES_PER_IP + 2; i++) expect((await act({ action: "like" })).status).toBe(401);
    expect(attempts).toEqual([]);
    expect((await unlock({ accessCode: CODE })).status).toBe(200);
  });

  it("answers the 51st failure across many IPs with 429, for every IP, for an hour", async () => {
    // Five failures from each of ten IPs: no IP reaches its own limit.
    for (let ip = 0; ip < MAX_FAILURES_PER_RESOURCE / 5; ip++) {
      await failFromOneIp(5, `203.0.113.${ip + 1}`);
    }
    const fresh = "192.0.2.200";
    const response = await unlock({ accessCode: "wrong-guess-51" }, fresh);
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("3600");
    expect(await response.json()).toEqual({ error: PER_RESOURCE_MESSAGE });
    expect((await unlock({ accessCode: CODE }, fresh)).status).toBe(429);

    vi.setSystemTime(minutes(30));
    expect((await unlock({ accessCode: CODE }, fresh)).status).toBe(429);
    vi.setSystemTime(minutes(60.1));
    expect((await unlock({ accessCode: CODE }, fresh)).status).toBe(200);
  });

  it("keeps each gallery's count separate", async () => {
    await failFromOneIp(MAX_FAILURES_PER_IP);
    expect(attempts.every((a) => a.kind === "gallery" && a.resourceId === GALLERY_ID)).toBe(true);
    attempts.forEach((a) => (a.resourceId = "another-gallery"));
    expect((await unlock({ accessCode: CODE })).status).toBe(200);
  });

  it("does not let one IP's right code reset another IP's count", async () => {
    await failFromOneIp(MAX_FAILURES_PER_IP, "198.51.100.7");
    expect((await unlock({ accessCode: CODE }, "198.51.100.8")).status).toBe(200);
    expect((await unlock({ accessCode: CODE }, "198.51.100.7")).status).toBe(429);
  });

  it("stores a keyed hash of the IP, never the address", async () => {
    await failFromOneIp(1, "198.51.100.7");
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({ kind: "gallery", resourceId: GALLERY_ID, ipHash: hashIp("198.51.100.7") });
    expect(attempts[0].ipHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(attempts[0])).not.toContain("198.51.100.7");
    // _id is the driver's (the fake store adds one the same way).
    expect(Object.keys(attempts[0]).filter((key) => key !== "_id").sort()).toEqual(["at", "ipHash", "kind", "resourceId"]);
  });

  it("compares at most 10 codes from one IP when the guesses arrive at once", async () => {
    // Before 2026-12-09 the count was read before any failure was written, so a burst of
    // parallel guesses all saw 0 failures and every one was compared.
    const burst = Array.from({ length: 30 }, (_, i) => unlock({ accessCode: `parallel-guess-${i}` }));
    const statuses = (await Promise.all(burst)).map((response) => response.status);
    expect(statuses.filter((status) => status === 401).length).toBeLessThanOrEqual(MAX_FAILURES_PER_IP);
    expect(statuses.every((status) => status === 401 || status === 429)).toBe(true);
    expect(attempts.length).toBeLessThanOrEqual(MAX_FAILURES_PER_IP);
  });

  it("counts every address in one IPv6 /64 as one IP", async () => {
    for (let i = 0; i < MAX_FAILURES_PER_IP; i++) {
      const ip = `2001:db8:1:2::${(i + 1).toString(16)}`;
      expect((await unlock({ accessCode: `wrong-guess-${i}` }, ip)).status).toBe(401);
    }
    expect((await unlock({ accessCode: CODE }, "2001:0db8:0001:0002:abcd:ef01:2345:6789")).status).toBe(429);
    // The next /64 is another network.
    expect((await unlock({ accessCode: CODE }, "2001:db8:1:3::1")).status).toBe(200);
  });

  it("counts an IPv4-mapped IPv6 address as the IPv4 address", async () => {
    await failFromOneIp(MAX_FAILURES_PER_IP, "198.51.100.7");
    expect((await unlock({ accessCode: CODE }, "::ffff:198.51.100.7")).status).toBe(429);
  });

  it("fails closed when the attempts collection is down: 500, even for the right code, and nothing happens", async () => {
    state.failAttempts = true;
    expect((await unlock({ accessCode: CODE })).status).toBe(500);
    expect((await act({ action: "like" }, CODE)).status).toBe(500);
    expect((await downloadOne(CODE)).status).toBe(500);
    expectNothingHappened();
  });

  it("does not keep a row for the right code", async () => {
    expect((await unlock({ accessCode: CODE })).status).toBe(200);
    expect((await act({ action: "like" }, CODE)).status).toBe(200);
    expect(attempts).toEqual([]);
  });

  it("does not count a public gallery's calls at all", async () => {
    state.gallery = gallery({}, { requirePassword: false });
    for (let i = 0; i < MAX_FAILURES_PER_IP + 2; i++) {
      expect((await act({ action: "like" }, `wrong-guess-${i}`)).status).toBe(200);
    }
    expect(attempts).toEqual([]);
  });
});

describe("GET /api/client-gallery/[galleryId]", () => {
  const load = () => getGallery(new NextRequest(`http://localhost/api/client-gallery/${GALLERY_ID}`), galleryParams);

  it("returns only what the code form needs for a protected gallery", async () => {
    const response = await load();
    expect(response.status).toBe(200);
    expect((await response.json()).gallery).toEqual({
      galleryId: GALLERY_ID,
      eventName: "Spring Gala",
      clientName: "Sam Client",
      settings: { requirePassword: true },
      photos: [],
    });
  });

  it("returns a public gallery whole, without its code or the client's email", async () => {
    state.gallery = gallery({ description: "Gala night" }, { requirePassword: false });
    const data = (await (await load()).json()).gallery;
    expect(data.photos).toHaveLength(1);
    expect(data.description).toBe("Gala night");
    expect(data).not.toHaveProperty("accessCode");
    expect(data).not.toHaveProperty("clientEmail");
  });

  it("answers 404 and 410 as before", async () => {
    state.gallery = gallery({ expiresAt: new Date(Date.now() - 1000) });
    expect((await load()).status).toBe(410);
    state.gallery = null;
    expect((await load()).status).toBe(404);
  });
});
