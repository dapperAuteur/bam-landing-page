import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import type { Db, WithId } from "mongodb";
import clientPromise from "@/lib/db/mongodb";
import type { ClientGallery } from "@/types/client-gallery";

/**
 * The one access check for the public client-gallery API.
 *
 * The viewer (`app/client-gallery/[galleryId]/page.tsx`) proves the code once at
 * `/authenticate`, keeps it in memory, and sends it on every later call in this header. Every
 * route that writes, notifies the Inbox, or serves a file calls `requireGalleryAccess` first.
 *
 * The header carries the code URI-encoded (`encodeURIComponent`), because a browser refuses a
 * header value outside ISO-8859-1 and BAM types the codes by hand.
 *
 * A gallery whose `settings.requirePassword` is off is public (the GET route already serves its
 * photos to anyone), so it needs no code. One that is on needs a non-empty code that matches the
 * stored one; with no stored code, nothing matches, so the gallery stays closed.
 */
export const ACCESS_CODE_HEADER = "x-gallery-access-code";

const INVALID_CODE = "Invalid access code";

type GalleryDoc = WithId<ClientGallery>;

export type GalleryAccess =
  | { ok: true; db: Db; gallery: GalleryDoc }
  | { ok: false; response: NextResponse };

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/** Constant-time comparison. A missing, empty or non-string value on either side never matches. */
export function accessCodeMatches(stored: unknown, given: unknown): boolean {
  if (typeof stored !== "string" || stored.trim() === "") return false;
  if (typeof given !== "string" || given.trim() === "") return false;
  // Hashing both sides gives equal-length buffers, so timingSafeEqual never throws and the
  // comparison time does not depend on how long the stored code is.
  return timingSafeEqual(sha256(stored), sha256(given));
}

/** Same rule as the GET route: past `expiresAt` means gone. */
export function isGalleryExpired(gallery: Pick<ClientGallery, "expiresAt">): boolean {
  return Boolean(gallery.expiresAt) && new Date(gallery.expiresAt as Date) < new Date();
}

/** The code from the request header, decoded. Anything unreadable counts as no code. */
export function accessCodeFromRequest(request: Request): string | null {
  const raw = request.headers.get(ACCESS_CODE_HEADER);
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

export function invalidCodeResponse(): NextResponse {
  return NextResponse.json({ error: INVALID_CODE }, { status: 401 });
}

/** Loads the gallery and the database handle, or the 404 / 410 response to send instead. */
export async function loadGallery(galleryId: string): Promise<GalleryAccess> {
  const client = await clientPromise;
  const db = client.db("bam_portfolio");
  const gallery = await db.collection<ClientGallery>("client_galleries").findOne({ galleryId });

  if (!gallery) {
    return { ok: false, response: NextResponse.json({ error: "Gallery not found" }, { status: 404 }) };
  }
  if (isGalleryExpired(gallery)) {
    return { ok: false, response: NextResponse.json({ error: "Gallery expired" }, { status: 410 }) };
  }
  return { ok: true, db, gallery };
}

/**
 * 404 when the gallery does not exist, 410 when it has expired, 401 when it is protected and the
 * request's code is missing or wrong. On success, the caller gets the gallery it may act on.
 */
export async function requireGalleryAccess(request: Request, galleryId: string): Promise<GalleryAccess> {
  const loaded = await loadGallery(galleryId);
  if (!loaded.ok) return loaded;

  if (loaded.gallery.settings?.requirePassword) {
    if (!accessCodeMatches(loaded.gallery.accessCode, accessCodeFromRequest(request))) {
      return { ok: false, response: invalidCodeResponse() };
    }
  }
  return loaded;
}
