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
  kind: string;
  resourceId: string;
  ipHash: string;
  at: Date;
}

const { state, writes, attempts, notifyInbox, fetchMock } = vi.hoisted(() => {
  const state = { gallery: null as Record<string, unknown> | null };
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

function matchesAttempt(doc: Attempt, filter: Record<string, unknown>): boolean {
  for (const [key, value] of Object.entries(filter)) {
    if (key === "at") {
      if (doc.at < (value as { $gte: Date }).$gte) return false;
    } else if (doc[key as keyof Attempt] !== value) {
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
          return attempts.filter((a) => matchesAttempt(a, filter)).length;
        },
        insertOne: async (doc: Attempt) => {
          if (name !== "access_attempts") throw new Error(`unexpected insertOne on ${name}`);
          attempts.push(doc);
          return { acknowledged: true };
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
import { POST as authenticate } from "@/app/api/client-gallery/[galleryId]/authenticate/route";
import { POST as photoAction } from "@/app/api/client-gallery/[galleryId]/photos/[photoId]/route";
import { POST as download } from "@/app/api/client-gallery/[galleryId]/download/[photoId]/route";
import { POST as downloadAll } from "@/app/api/client-gallery/[galleryId]/download-all/route";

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

function post(path: string, options: { code?: string; rawCode?: string; body?: unknown } = {}): NextRequest {
  const headers: Record<string, string> = { "content-type": "application/json", "x-forwarded-for": "198.51.100.7" };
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

const act = (body: unknown, code?: string) =>
  photoAction(post(`/api/client-gallery/${GALLERY_ID}/photos/${PHOTO_ID}`, { body, code }), photoParams);
const downloadOne = (code?: string) =>
  download(post(`/api/client-gallery/${GALLERY_ID}/download/${PHOTO_ID}`, { code }), photoParams);
const downloadZip = (code?: string) =>
  downloadAll(post(`/api/client-gallery/${GALLERY_ID}/download-all`, { code }), galleryParams);
const unlock = (body: unknown) =>
  authenticate(post(`/api/client-gallery/${GALLERY_ID}/authenticate`, { body }), galleryParams);

let consoleError: ReturnType<typeof vi.spyOn>;

const galleryWrites = () => writes.filter((w) => w.collection === "client_galleries");

beforeEach(() => {
  state.gallery = gallery();
  writes.length = 0;
  attempts.length = 0;
  notifyInbox.mockClear();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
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
