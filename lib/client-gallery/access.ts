import "server-only";
import { NextResponse } from "next/server";
import type { Db, WithId } from "mongodb";
import clientPromise from "@/lib/db/mongodb";
import type { ClientGallery } from "@/types/client-gallery";
import { accessCodeMatches, checkAccessCode, invalidCodeResponse } from "@/lib/access/access-code";

// The compare and the 401 moved to lib/access/access-code.ts (shared with the client portal) on
// 2026-12-09; they stay exported here so the gallery routes keep one import.
export { accessCodeMatches, invalidCodeResponse };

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
 *
 * Every code check goes through the guess limit (lib/access/guess-limit.ts): a wrong code is
 * recorded, and too many recent failures answer 429 before the code is compared, here and at
 * `/authenticate`, so no gallery route can be used to try codes one after another.
 */
export const ACCESS_CODE_HEADER = "x-gallery-access-code";

type GalleryDoc = WithId<ClientGallery>;

export type GalleryAccess =
  | { ok: true; db: Db; gallery: GalleryDoc }
  | { ok: false; response: NextResponse };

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
 * 404 when the gallery does not exist, 410 when it has expired, 429 when this IP or everyone has
 * failed too often on it lately, 401 when it is protected and the request's code is missing or
 * wrong (a wrong code counts toward the limit). On success, the caller gets the gallery it may
 * act on.
 */
export async function requireGalleryAccess(request: Request, galleryId: string): Promise<GalleryAccess> {
  const loaded = await loadGallery(galleryId);
  if (!loaded.ok) return loaded;

  if (loaded.gallery.settings?.requirePassword) {
    const check = await checkAccessCode(
      loaded.db,
      { kind: "gallery", id: galleryId },
      request,
      loaded.gallery.accessCode,
      accessCodeFromRequest(request)
    );
    if (!check.ok) return check;
  }
  return loaded;
}
