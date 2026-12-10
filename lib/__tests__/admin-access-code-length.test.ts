import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * The admin create and update routes for galleries and portal projects saved any access code,
 * however short. A new or changed code now needs 8 characters (lib/access/rules.ts), checked on
 * the server; an unchanged older code still saves, so no client loses access; and a gallery or
 * project with Require Password off may keep an empty code.
 *
 * Fake admin session and fake database only. The codes below are made-up test values.
 */

interface Doc {
  [key: string]: unknown;
}

const { state, inserts, updates, deletes } = vi.hoisted(() => ({
  state: { gallery: null as Doc | null, project: null as Doc | null },
  inserts: [] as { collection: string; doc: Doc }[],
  updates: [] as { collection: string; filter: Doc; update: Doc }[],
  deletes: [] as { collection: string; filter: Doc }[],
}));

vi.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
vi.mock("next-auth/next", () => ({ getServerSession: async () => ({ user: { id: "admin-1", role: "admin" } }) }));
vi.mock("cloudinary", () => ({ v2: { config: vi.fn(), api: {} } }));
vi.mock("@/lib/outbox-trigger", () => ({ fireOutboxDrafts: vi.fn() }));
vi.mock("@/lib/cloudinary", () => ({
  uploadToCloudinary: vi.fn(),
  getThumbnailUrl: vi.fn(),
  getVideoThumbnailUrl: vi.fn(),
  getDocumentPreviewUrl: vi.fn(),
  getMediaTypeFromMime: vi.fn(),
}));
vi.mock("@/lib/db/mongodb", () => ({
  default: Promise.resolve({
    db: () => ({
      collection: (name: string) => ({
        findOne: async (query: Doc) => {
          if (name === "client_galleries") {
            return state.gallery && query.galleryId === state.gallery.galleryId ? structuredClone(state.gallery) : null;
          }
          if (name === "client_projects") {
            return state.project && query.projectId === state.project.projectId ? structuredClone(state.project) : null;
          }
          return null;
        },
        insertOne: async (doc: Doc) => {
          inserts.push({ collection: name, doc });
          return { acknowledged: true };
        },
        updateOne: async (filter: Doc, update: Doc) => {
          updates.push({ collection: name, filter, update });
          return { matchedCount: 1 };
        },
        deleteMany: async (filter: Doc) => {
          deletes.push({ collection: name, filter });
          return { deletedCount: 1 };
        },
      }),
    }),
  }),
}));

import { POST as createGallery } from "@/app/api/admin/galleries/route";
import { PUT as updateGallery } from "@/app/api/admin/galleries/[galleryId]/route";
import { POST as createProject } from "@/app/api/admin/projects/route";
import { PUT as updateProject } from "@/app/api/admin/projects/[projectId]/route";
import { PUT as updateGalleryPhotos } from "@/app/api/admin/galleries/[galleryId]/photos/route";

const SEVEN = "seven77";
const EIGHT = "eight888";

function json(path: string, method: string, body: unknown): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const galleryBody = (accessCode: unknown, requirePassword: boolean) => ({
  clientName: "Sam Client",
  clientEmail: "sam@example.test",
  eventName: "Spring Gala",
  eventDate: "2026-05-01",
  accessCode,
  settings: { requirePassword, allowDownloads: true, allowFullSize: false, allowSocialSharing: false, showMetadata: false, layout: "grid" },
});

const projectBody = (accessCode: unknown) => ({
  clientName: "Sam Client",
  clientEmail: "sam@example.test",
  projectName: "Spring Campaign",
  accessCode,
});

const galleryParams = { params: Promise.resolve({ galleryId: "g-1" }) };
const projectParams = { params: Promise.resolve({ projectId: "p-1" }) };

const postGallery = (accessCode: unknown, requirePassword: boolean) =>
  createGallery(json("/api/admin/galleries", "POST", galleryBody(accessCode, requirePassword)));
const putGallery = (body: unknown) => updateGallery(json("/api/admin/galleries/g-1", "PUT", body), galleryParams);
const postProject = (body: unknown) => createProject(json("/api/admin/projects", "POST", body));
const putProject = (body: unknown) => updateProject(json("/api/admin/projects/p-1", "PUT", body), projectParams);
const putGalleryPhotos = (body: unknown) =>
  updateGalleryPhotos(json("/api/admin/galleries/g-1/photos", "PUT", body), galleryParams);

beforeEach(() => {
  state.gallery = { galleryId: "g-1", accessCode: "abc", settings: { requirePassword: true } };
  state.project = { projectId: "p-1", accessCode: "abcd", settings: { requirePassword: true } };
  inserts.length = 0;
  updates.length = 0;
  deletes.length = 0;
});

describe("admin galleries", () => {
  it("refuses a 7-character code on create, with Require Password on or off", async () => {
    for (const requirePassword of [true, false]) {
      const response = await postGallery(SEVEN, requirePassword);
      expect(response.status).toBe(400);
      expect((await response.json()).error).toMatch(/at least 8 characters/);
    }
    expect(inserts).toEqual([]);
  });

  it("creates a gallery with an 8-character code, trimmed", async () => {
    expect((await postGallery(`  ${EIGHT}  `, true)).status).toBe(200);
    expect(inserts[0].doc.accessCode).toBe(EIGHT);
  });

  it("allows an empty code only with Require Password off", async () => {
    expect((await postGallery("", false)).status).toBe(200);
    expect((await postGallery("", true)).status).toBe(400);
    expect(inserts).toHaveLength(1);
  });

  it("refuses a code that is not text", async () => {
    expect((await postGallery(12345678, true)).status).toBe(400);
    expect(inserts).toEqual([]);
  });

  it("refuses changing a code to 7 characters", async () => {
    const response = await putGallery({ ...galleryBody(SEVEN, true), _id: "x" });
    expect(response.status).toBe(400);
    expect(updates).toEqual([]);
  });

  it("keeps an existing short code working when it is saved unchanged", async () => {
    const response = await putGallery(galleryBody("abc", true));
    expect(response.status).toBe(200);
    expect(updates).toHaveLength(1);
    expect((updates[0].update.$set as Doc).accessCode).toBe("abc");
  });

  it("refuses turning Require Password on with no code", async () => {
    state.gallery = { galleryId: "g-1", accessCode: "", settings: { requirePassword: false } };
    expect((await putGallery(galleryBody("", true))).status).toBe(400);
    expect((await putGallery(galleryBody("", false))).status).toBe(200);
  });
});

describe("admin portal projects", () => {
  it("refuses a 7-character code on create", async () => {
    const response = await postProject(projectBody(SEVEN));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/at least 8 characters/);
    expect(inserts).toEqual([]);
  });

  it("creates a protected project with an 8-character code, and a public one with none", async () => {
    expect((await postProject(projectBody(EIGHT))).status).toBe(200);
    expect(inserts[0].doc).toMatchObject({ accessCode: EIGHT, settings: { requirePassword: true } });
    expect((await postProject(projectBody(""))).status).toBe(200);
    expect(inserts[1].doc.settings).toMatchObject({ requirePassword: false });
  });

  it("refuses Require Password on with no code on create", async () => {
    expect((await postProject({ ...projectBody(""), settings: { requirePassword: true } })).status).toBe(400);
    expect(inserts).toEqual([]);
  });

  it("refuses changing a code to 7 characters", async () => {
    expect((await putProject({ accessCode: SEVEN })).status).toBe(400);
    expect(updates).toEqual([]);
    expect(deletes).toEqual([]);
  });

  it("keeps an existing short code working when it is saved unchanged, and keeps its sessions", async () => {
    expect((await putProject({ accessCode: "abcd", settings: { requirePassword: true } })).status).toBe(200);
    expect(updates).toHaveLength(1);
    expect(deletes).toEqual([]);
  });

  it("saves a new 8-character code and signs the client out of the portal", async () => {
    expect((await putProject({ accessCode: EIGHT, settings: { requirePassword: true } })).status).toBe(200);
    expect((updates[0].update.$set as Doc).accessCode).toBe(EIGHT);
    expect(deletes).toEqual([{ collection: "client_sessions", filter: { projectId: "p-1" } }]);
  });

  it("refuses turning Require Password on with no code", async () => {
    state.project = { projectId: "p-1", settings: { requirePassword: false } };
    expect((await putProject({ settings: { requirePassword: true } })).status).toBe(400);
    expect(updates).toEqual([]);
  });

  it("leaves an update that touches neither the code nor the settings alone", async () => {
    expect((await putProject({ description: "New text" })).status).toBe(200);
    expect(updates).toHaveLength(1);
  });
});

describe("no admin route writes around the code rule", () => {
  it("the gallery photos PUT (a raw $set) refuses a short code and an empty one under Require Password", async () => {
    expect((await putGalleryPhotos({ accessCode: "abc1" })).status).toBe(400);
    expect((await putGalleryPhotos({ accessCode: "", settings: { requirePassword: true } })).status).toBe(400);
    expect(updates).toEqual([]);
    expect((await putGalleryPhotos({ accessCode: EIGHT })).status).toBe(200);
    expect((updates[0].update.$set as Doc).accessCode).toBe(EIGHT);
  });

  it("refuses dotted and $ field names, which $set would apply below the checked fields", async () => {
    state.project = { projectId: "p-1", accessCode: "", settings: { requirePassword: false } };
    state.gallery = { galleryId: "g-1", accessCode: "", settings: { requirePassword: false } };
    for (const body of [{ "settings.requirePassword": true }, { $where: "1" }, { "accessCode.x": "y" }]) {
      expect((await putProject(body)).status).toBe(400);
      expect((await putGallery(body)).status).toBe(400);
      expect((await putGalleryPhotos(body)).status).toBe(400);
    }
    expect(updates).toEqual([]);
  });
});
