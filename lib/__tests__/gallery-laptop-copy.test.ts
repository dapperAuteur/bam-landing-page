import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * "Allow Full Size Downloads" off gives clients laptop-size copies of photos (2560 px on the long
 * edge), in downloads, in the zip, and in the links the viewer receives. Ticked, they get the
 * original files. Videos and documents are always the original files.
 *
 * Fake database and fake fetch only; the Cloudinary library builds real URLs for a made-up cloud.
 */

const { state, writes, fetchMock } = vi.hoisted(() => {
  process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  // The access-code guess limit hashes the IP with this; a made-up test value.
  process.env.JWT_SECRET = "test-only-laptop-copy-secret-not-real";
  const state = { gallery: null as Record<string, unknown> | null, failLaptop: false };
  const writes: { collection: string }[] = [];
  const fetchMock = vi.fn(async (url: string) => {
    if (state.failLaptop && url.includes("c_limit")) return new Response("busy", { status: 502 });
    return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
  });
  return { state, writes, fetchMock };
});

vi.mock("@/lib/db/mongodb", () => ({
  default: Promise.resolve({
    db: () => ({
      collection: (name: string) => ({
        findOne: async (query: Record<string, unknown>) => {
          if (name !== "client_galleries" || !state.gallery) return null;
          return query.galleryId === state.gallery.galleryId ? structuredClone(state.gallery) : null;
        },
        updateOne: async () => {
          writes.push({ collection: name });
          return { matchedCount: 1 };
        },
        // access_attempts (the guess limit): nothing recorded, so the right code always passes.
        countDocuments: async () => 0,
        insertOne: async () => ({ acknowledged: true, insertedId: 1 }),
        deleteOne: async () => ({ deletedCount: 1 }),
      }),
    }),
  }),
}));

import { LAPTOP_LONG_EDGE, extensionFromDisposition } from "@/lib/client-gallery/downloads";
import {
  laptopContentType,
  laptopCopyUrl,
  laptopFormat,
  mediaForViewer,
  usesLaptopCopy,
} from "@/lib/client-gallery/laptop-copy";
import { POST as download } from "@/app/api/client-gallery/[galleryId]/download/[photoId]/route";
import { POST as downloadAll } from "@/app/api/client-gallery/[galleryId]/download-all/route";
import { POST as authenticate } from "@/app/api/client-gallery/[galleryId]/authenticate/route";
import { GET as getGallery } from "@/app/api/client-gallery/[galleryId]/route";

const GALLERY_ID = "harbor-day";
const ORIGINAL = "https://media.example.test/originals/photo-1.heic";

const photo = {
  id: "photo-1",
  cloudinaryId: "bam-photography/galleries/photo-1",
  originalUrl: ORIGINAL,
  thumbnailUrl: "https://media.example.test/thumbs/photo-1.jpg",
  title: "Dock",
  metadata: { format: "heic", size: 9_000_000, width: 6000, height: 4000 },
  uploadedAt: "2026-12-01",
};
const video = {
  id: "video-1",
  cloudinaryId: "bam-photography/galleries/video-1",
  originalUrl: "https://media.example.test/originals/video-1.mp4",
  thumbnailUrl: "https://media.example.test/thumbs/video-1.jpg",
  mediaType: "video" as const,
  resourceType: "video",
  mimeType: "video/mp4",
  metadata: { format: "mp4", size: 50_000_000 },
  uploadedAt: "2026-12-01",
};
const pdf = {
  id: "doc-1",
  cloudinaryId: "bam-photography/galleries/doc-1.pdf",
  originalUrl: "https://media.example.test/originals/doc-1.pdf",
  thumbnailUrl: "https://media.example.test/thumbs/doc-1.jpg",
  mediaType: "document" as const,
  resourceType: "raw",
  mimeType: "application/pdf",
  metadata: { format: "pdf", size: 200_000 },
  uploadedAt: "2026-12-01",
};

function gallery(settings: Record<string, unknown>) {
  return {
    galleryId: GALLERY_ID,
    eventName: "Harbor Day",
    clientName: "Sam Client",
    clientEmail: "sam@example.test",
    eventDate: "2026-12-01",
    settings: {
      requirePassword: false,
      allowDownloads: true,
      allowSocialSharing: false,
      showMetadata: false,
      layout: "grid",
      ...settings,
    },
    photos: [photo, video, pdf],
  };
}

function post(path: string, body?: unknown): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.7" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const downloadOne = (photoId: string) =>
  download(post(`/api/client-gallery/${GALLERY_ID}/download/${photoId}`), {
    params: Promise.resolve({ galleryId: GALLERY_ID, photoId }),
  });
const galleryParams = { params: Promise.resolve({ galleryId: GALLERY_ID }) };
const fetchedUrls = () => fetchMock.mock.calls.map(([url]) => String(url));

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  state.failLaptop = false;
  writes.length = 0;
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  consoleError.mockRestore();
});

describe("the laptop copy", () => {
  it("is 2560 px on the long edge, never enlarged", () => {
    expect(LAPTOP_LONG_EDGE).toBe(2560);
    const url = laptopCopyUrl(photo, "download");
    expect(url).toMatch(/^https:\/\/res\.cloudinary\.com\/test-cloud\/image\/upload\//);
    expect(url).toContain("c_limit");
    expect(url).toContain("w_2560");
    expect(url).toContain("h_2560");
    expect(url).toContain("q_auto:best");
    expect(url).toContain("bam-photography/galleries/photo-1.jpg");
  });

  it("lets the browser pick the format for viewing, and fixes it for downloads", () => {
    expect(laptopCopyUrl(photo, "view")).toContain("f_auto");
    expect(laptopCopyUrl(photo, "download")).not.toContain("f_auto");
  });

  it("keeps common web formats and turns the rest into JPEG", () => {
    const as = (format?: string) => laptopFormat({ id: "x", metadata: format ? { format, size: 1 } : undefined });
    expect(as("jpg")).toBe("jpg");
    expect(as("JPEG")).toBe("jpg");
    expect(as("png")).toBe("png");
    expect(as("webp")).toBe("webp");
    expect(as("heic")).toBe("jpg");
    expect(as("tiff")).toBe("jpg");
    expect(as()).toBe("jpg");
    expect(laptopContentType("jpg")).toBe("image/jpeg");
    expect(laptopContentType("png")).toBe("image/png");
  });

  it("applies to photos only, unless downloads and the box are both on", () => {
    expect(usesLaptopCopy({ allowDownloads: true, allowFullSize: false }, photo)).toBe(true);
    expect(usesLaptopCopy({ allowDownloads: true }, photo)).toBe(true);
    expect(usesLaptopCopy(undefined, photo)).toBe(true);
    expect(usesLaptopCopy({ allowDownloads: true, allowFullSize: true }, photo)).toBe(false);
    expect(usesLaptopCopy({ allowDownloads: true, allowFullSize: false }, video)).toBe(false);
    expect(usesLaptopCopy({ allowDownloads: true, allowFullSize: false }, pdf)).toBe(false);
  });

  it("treats a box stored on with downloads off as off, like the admin form shows it", () => {
    expect(usesLaptopCopy({ allowDownloads: false, allowFullSize: true }, photo)).toBe(true);
    expect(mediaForViewer({ allowDownloads: false, allowFullSize: true }, [photo])[0].originalUrl).not.toBe(ORIGINAL);
  });
});

describe("downloading one file", () => {
  it("box off: a photo comes as a laptop-size JPEG, and the original is never fetched", async () => {
    state.gallery = gallery({ allowFullSize: false });
    const response = await downloadOne("photo-1");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="Harbor Day-Dock.jpg"');
    expect(fetchedUrls()).toHaveLength(1);
    expect(fetchedUrls()[0]).toContain("c_limit,h_2560");
    expect(fetchedUrls()).not.toContain(ORIGINAL);
    expect(writes.filter((w) => w.collection === "gallery_access")).toHaveLength(1);
  });

  it("box off: a failed copy fails the download instead of sending the original", async () => {
    state.gallery = gallery({ allowFullSize: false });
    state.failLaptop = true;
    const response = await downloadOne("photo-1");
    expect(response.status).toBe(500);
    expect(fetchedUrls()).toHaveLength(1);
    expect(fetchedUrls()).not.toContain(ORIGINAL);
    expect(writes.filter((w) => w.collection === "gallery_access")).toHaveLength(0);
  });

  it("box on: a photo comes at full size, as before", async () => {
    state.gallery = gallery({ allowFullSize: true });
    const response = await downloadOne("photo-1");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="Harbor Day-Dock.heic"');
    expect(fetchedUrls()[0]).not.toContain("c_limit");
  });

  it("box off: a video and a document are still the original files", async () => {
    state.gallery = gallery({ allowFullSize: false });
    expect((await downloadOne("video-1")).status).toBe(200);
    expect((await downloadOne("doc-1")).status).toBe(200);
    expect(fetchedUrls().some((url) => url.includes("c_limit"))).toBe(false);
    expect(fetchedUrls()).toContain(pdf.originalUrl);
  });
});

describe("downloading the whole gallery", () => {
  it("box off: zips the photo's laptop copy and the other files' originals", async () => {
    state.gallery = gallery({ allowFullSize: false });
    const response = await downloadAll(post(`/api/client-gallery/${GALLERY_ID}/download-all`), galleryParams);
    expect(response.status).toBe(200);
    expect(fetchedUrls()).toHaveLength(3);
    expect(fetchedUrls()[0]).toContain("c_limit,h_2560");
    expect(fetchedUrls()).not.toContain(ORIGINAL);
    expect(fetchedUrls()).toContain(video.originalUrl);
    expect(fetchedUrls()).toContain(pdf.originalUrl);
  });

  it("box on: zips the originals, as before", async () => {
    state.gallery = gallery({ allowFullSize: true });
    const response = await downloadAll(post(`/api/client-gallery/${GALLERY_ID}/download-all`), galleryParams);
    expect(response.status).toBe(200);
    expect(fetchedUrls()).toEqual([ORIGINAL, video.originalUrl, pdf.originalUrl]);
  });

  it("fails rather than zipping an error page under a photo's name", async () => {
    state.gallery = gallery({ allowFullSize: false });
    state.failLaptop = true;
    const response = await downloadAll(post(`/api/client-gallery/${GALLERY_ID}/download-all`), galleryParams);
    expect(response.status).toBe(500);
  });
});

describe("what the viewer receives", () => {
  const originalUrls = async (response: Response) =>
    ((await response.json()).gallery.photos as { originalUrl: string }[]).map((p) => p.originalUrl);

  it("box off: the photo's link is the laptop copy, so Save image gets no more than Download", async () => {
    state.gallery = gallery({ allowFullSize: false });
    const urls = await originalUrls(await getGallery(new NextRequest("http://localhost/x"), galleryParams));
    expect(urls[0]).toContain("c_limit,f_auto,h_2560");
    expect(urls).not.toContain(ORIGINAL);
    expect(urls[1]).toBe(video.originalUrl);
    expect(urls[2]).toBe(pdf.originalUrl);
  });

  it("box off: the same after an access code unlocks the gallery", async () => {
    state.gallery = { ...gallery({ allowFullSize: false, requirePassword: true }), accessCode: "made-up-code-77" };
    const response = await authenticate(
      post(`/api/client-gallery/${GALLERY_ID}/authenticate`, { accessCode: "made-up-code-77" }),
      galleryParams
    );
    expect(response.status).toBe(200);
    expect(await originalUrls(response)).not.toContain(ORIGINAL);
  });

  it("box on: the original links, unchanged", async () => {
    state.gallery = gallery({ allowFullSize: true });
    const urls = await originalUrls(await getGallery(new NextRequest("http://localhost/x"), galleryParams));
    expect(urls).toEqual([ORIGINAL, video.originalUrl, pdf.originalUrl]);
  });

  it("copes with a gallery that has no photos field", () => {
    expect(mediaForViewer({ allowDownloads: true, allowFullSize: false }, undefined)).toEqual([]);
  });
});

describe("the saved file's name", () => {
  it("takes the extension the server chose", () => {
    expect(extensionFromDisposition('attachment; filename="Harbor Day-Dock.jpg"')).toBe("jpg");
    expect(extensionFromDisposition('attachment; filename="Harbor Day-Dock.PNG"')).toBe("png");
    expect(extensionFromDisposition("attachment")).toBeNull();
    expect(extensionFromDisposition(null)).toBeNull();
  });
});
