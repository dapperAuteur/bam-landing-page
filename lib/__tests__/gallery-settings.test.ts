import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * "Allow Full Size Downloads" could be on while "Allow Downloads" was off. Full size is a kind of
 * download, so the admin form now greys it out, and every admin save (create and update) stores it
 * off whenever downloads are off.
 *
 * Fake admin session and fake database only. The codes below are made-up test values.
 */

interface Doc {
  [key: string]: unknown;
}

const { state, inserts, updates } = vi.hoisted(() => ({
  state: { gallery: null as Doc | null },
  inserts: [] as Doc[],
  updates: [] as Doc[],
}));

vi.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
vi.mock("next-auth/next", () => ({ getServerSession: async () => ({ user: { id: "admin-1", role: "admin" } }) }));
vi.mock("cloudinary", () => ({ v2: { config: vi.fn(), api: {} } }));
vi.mock("@/lib/outbox-trigger", () => ({ fireOutboxDrafts: vi.fn() }));
vi.mock("@/lib/db/mongodb", () => ({
  default: Promise.resolve({
    db: () => ({
      collection: () => ({
        findOne: async (query: Doc) =>
          state.gallery && query.galleryId === state.gallery.galleryId ? structuredClone(state.gallery) : null,
        insertOne: async (doc: Doc) => {
          inserts.push(doc);
          return { acknowledged: true };
        },
        updateOne: async (_filter: Doc, update: Doc) => {
          updates.push(update);
          return { matchedCount: 1 };
        },
      }),
    }),
  }),
}));

import { normalizeGallerySettings } from "@/lib/client-gallery/settings";
import { POST as createGallery } from "@/app/api/admin/galleries/route";
import { PUT as updateGallery } from "@/app/api/admin/galleries/[galleryId]/route";

function json(path: string, method: string, body: unknown): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const contradiction = { allowDownloads: false, allowFullSize: true, requirePassword: false, layout: "grid" };

beforeEach(() => {
  state.gallery = {
    galleryId: "g-1",
    accessCode: "eight888",
    settings: { allowDownloads: true, allowFullSize: true, requirePassword: false },
  };
  inserts.length = 0;
  updates.length = 0;
});

describe("normalizeGallerySettings", () => {
  it("turns full size off when downloads are off or unset", () => {
    expect(normalizeGallerySettings(contradiction)).toEqual({ ...contradiction, allowFullSize: false });
    expect(normalizeGallerySettings({ allowFullSize: true })).toEqual({ allowFullSize: false });
  });

  it("leaves every other combination as it is", () => {
    const both = { allowDownloads: true, allowFullSize: true };
    const neither = { allowDownloads: false, allowFullSize: false };
    const downloadsOnly = { allowDownloads: true, allowFullSize: false };
    expect(normalizeGallerySettings(both)).toBe(both);
    expect(normalizeGallerySettings(neither)).toBe(neither);
    expect(normalizeGallerySettings(downloadsOnly)).toBe(downloadsOnly);
    expect(normalizeGallerySettings(undefined)).toBeUndefined();
  });
});

describe("admin gallery saves", () => {
  it("create stores full size off when downloads are off", async () => {
    const res = await createGallery(
      json("/api/admin/galleries", "POST", {
        clientName: "Sam Client",
        eventName: "Spring Shoot",
        accessCode: "",
        settings: contradiction,
      }),
    );
    expect(res.status).toBe(200);
    expect(inserts[0].settings).toMatchObject({ allowDownloads: false, allowFullSize: false });
  });

  it("update stores full size off when downloads are turned off", async () => {
    const res = await updateGallery(
      json("/api/admin/galleries/g-1", "PUT", { accessCode: "eight888", settings: contradiction }),
      { params: Promise.resolve({ galleryId: "g-1" }) },
    );
    expect(res.status).toBe(200);
    expect((updates[0].$set as Doc).settings).toMatchObject({ allowDownloads: false, allowFullSize: false });
  });

  it("update keeps full size on when downloads stay on", async () => {
    const res = await updateGallery(
      json("/api/admin/galleries/g-1", "PUT", {
        accessCode: "eight888",
        settings: { allowDownloads: true, allowFullSize: true, requirePassword: false },
      }),
      { params: Promise.resolve({ galleryId: "g-1" }) },
    );
    expect(res.status).toBe(200);
    expect((updates[0].$set as Doc).settings).toMatchObject({ allowDownloads: true, allowFullSize: true });
  });
});
