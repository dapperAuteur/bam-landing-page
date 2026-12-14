import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * BAM, 2026-12-14: "as admin, I should be able to view all galleries and see existing access
 * code in case user loses it, its asking me for access code."
 *
 * A signed-in admin (the next-auth session with role "admin", the same check as every
 * /api/admin route) now opens a protected gallery without its code: the gallery GET returns it
 * whole, and the routes behind requireGalleryAccess let the admin through when no code is sent.
 * Everyone else gets exactly what they got before. The code itself is only in the admin-only
 * list route, never in a public answer.
 *
 * Fake session, fake database and a stubbed fetch only. The code below is a made-up test value.
 */

interface Attempt {
  _id?: number;
  kind: string;
  resourceId: string;
  ipHash: string;
  at: Date;
}

const { state, attempts } = vi.hoisted(() => {
  // The guess limit's IP hash is keyed from this; a made-up test value.
  process.env.JWT_SECRET = "test-only-admin-gallery-secret-not-real";
  return {
    state: {
      gallery: null as Record<string, unknown> | null,
      // What getServerSession answers: a session, null (signed out), or "throw".
      session: null as { user: { id: string; role?: string } } | null | "throw",
    },
    attempts: [] as Attempt[],
  };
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

vi.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
vi.mock("next-auth/next", () => ({
  getServerSession: async () => {
    if (state.session === "throw") throw new Error("session unreadable");
    return state.session;
  },
}));
vi.mock("@/lib/outbox-trigger", () => ({ fireOutboxDrafts: vi.fn() }));
vi.mock("@/lib/inbox/notifyInbox", () => ({ notifyInbox: vi.fn(async () => {}) }));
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
        find: () => ({
          sort: () => ({
            toArray: async () => (name === "client_galleries" && state.gallery ? [structuredClone(state.gallery)] : []),
          }),
        }),
        countDocuments: async (filter: Record<string, unknown>) =>
          attempts.filter((a) => matchesAttempt(a, filter)).length,
        insertOne: async (doc: Attempt) => {
          const insertedId = (nextAttemptId += 1);
          doc._id = insertedId;
          attempts.push(doc);
          return { acknowledged: true, insertedId };
        },
        deleteOne: async (filter: { _id?: number }) => {
          const index = attempts.findIndex((a) => a._id === filter._id);
          if (index >= 0) attempts.splice(index, 1);
          return { deletedCount: index >= 0 ? 1 : 0 };
        },
        updateOne: async () => ({ matchedCount: 1 }),
      }),
    }),
  }),
}));

import { ACCESS_CODE_HEADER } from "@/lib/client-gallery/access";
import { GET as getGallery } from "@/app/api/client-gallery/[galleryId]/route";
import { POST as download } from "@/app/api/client-gallery/[galleryId]/download/[photoId]/route";
import { POST as photoAction } from "@/app/api/client-gallery/[galleryId]/photos/[photoId]/route";
import { GET as listGalleries } from "@/app/api/admin/galleries/route";

const GALLERY_ID = "sample-event-1";
const PHOTO_ID = "photo-1";
const CODE = "harbor-lights-42";

const ADMIN = { user: { id: "admin-1", role: "admin" } };
const NOT_ADMIN = { user: { id: "user-1", role: "user" } };

function gallery(settings: Record<string, unknown> = {}) {
  return {
    galleryId: GALLERY_ID,
    eventName: "Sample Event",
    clientName: "Sam Client",
    clientEmail: "sam@example.test",
    eventDate: "2026-05-01",
    description: "Spring shoot",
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
  };
}

const galleryParams = { params: Promise.resolve({ galleryId: GALLERY_ID }) };
const photoParams = { params: Promise.resolve({ galleryId: GALLERY_ID, photoId: PHOTO_ID }) };

async function openGallery() {
  const response = await getGallery(new NextRequest(`http://localhost/api/client-gallery/${GALLERY_ID}`), galleryParams);
  return { response, text: await response.text() };
}

function post(path: string, options: { code?: string; body?: unknown } = {}): NextRequest {
  const headers: Record<string, string> = { "content-type": "application/json", "x-forwarded-for": "198.51.100.7" };
  if (options.code !== undefined) headers[ACCESS_CODE_HEADER] = encodeURIComponent(options.code);
  return new NextRequest(`http://localhost${path}`, {
    method: "POST",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

const downloadOne = (code?: string) =>
  download(post(`/api/client-gallery/${GALLERY_ID}/download/${PHOTO_ID}`, { code }), photoParams);
const like = (code?: string) =>
  photoAction(post(`/api/client-gallery/${GALLERY_ID}/photos/${PHOTO_ID}`, { code, body: { action: "like" } }), photoParams);

beforeEach(() => {
  state.gallery = gallery();
  state.session = null;
  attempts.length = 0;
  vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 })));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /api/client-gallery/[galleryId] on a protected gallery", () => {
  it("gives a signed-in admin the photos without a code, marked adminView and not cached", async () => {
    state.session = ADMIN;
    const { response, text } = await openGallery();
    expect(response.status).toBe(200);
    const data = JSON.parse(text);
    expect(data.adminView).toBe(true);
    expect(data.gallery.photos).toHaveLength(1);
    expect(data.gallery.settings.requirePassword).toBe(true);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  for (const [label, session] of [
    ["a signed-out visitor", null],
    ["a signed-in user who is not an admin", NOT_ADMIN],
    ["a request whose session cannot be read", "throw"],
  ] as const) {
    it(`gives ${label} no photos, as before`, async () => {
      state.session = session;
      const { response, text } = await openGallery();
      expect(response.status).toBe(200);
      const data = JSON.parse(text);
      expect(data).not.toHaveProperty("adminView");
      expect(data.gallery).toEqual({
        galleryId: GALLERY_ID,
        eventName: "Sample Event",
        clientName: "Sam Client",
        settings: { requirePassword: true },
        photos: [],
      });
    });
  }

  it("keeps a gallery with no settings closed, even for an admin", async () => {
    state.session = ADMIN;
    state.gallery = { ...gallery(), settings: undefined };
    const data = JSON.parse((await openGallery()).text);
    expect(data.gallery.photos).toEqual([]);
    expect(data).not.toHaveProperty("adminView");
  });
});

describe("the public GET never includes the access code", () => {
  for (const [label, session] of [
    ["admin", ADMIN],
    ["visitor", null],
  ] as const) {
    for (const requirePassword of [true, false]) {
      it(`${label}, requirePassword ${requirePassword}`, async () => {
        state.session = session;
        state.gallery = gallery({ requirePassword });
        const { text } = await openGallery();
        expect(text).not.toContain(CODE);
        expect(text).not.toContain("accessCode");
        expect(text).not.toContain("sam@example.test");
      });
    }
  }
});

describe("routes behind requireGalleryAccess on a protected gallery", () => {
  it("let a signed-in admin download and act without a code, and count no guess", async () => {
    state.session = ADMIN;
    expect((await downloadOne()).status).toBe(200);
    expect((await like()).status).toBe(200);
    expect(attempts).toHaveLength(0);
  });

  it("still refuse a visitor and a non-admin with no code", async () => {
    for (const session of [null, NOT_ADMIN]) {
      state.session = session;
      expect((await downloadOne()).status).toBe(401);
      expect((await like()).status).toBe(401);
    }
  });

  it("check a code that is sent exactly as before, even from an admin", async () => {
    state.session = ADMIN;
    const response = await downloadOne("harbor-lights-41");
    expect(response.status).toBe(401);
    expect(attempts).toHaveLength(1);
    expect((await downloadOne(CODE)).status).toBe(200);
  });
});

describe("GET /api/admin/galleries", () => {
  it("includes each gallery's access code for an admin", async () => {
    state.session = ADMIN;
    const response = await listGalleries();
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.galleries[0].accessCode).toBe(CODE);
  });

  for (const [label, session] of [
    ["signed out", null],
    ["not an admin", NOT_ADMIN],
  ] as const) {
    it(`answers 401 with no code when ${label}`, async () => {
      state.session = session;
      const response = await listGalleries();
      expect(response.status).toBe(401);
      expect(await response.text()).not.toContain(CODE);
    });
  }
});
