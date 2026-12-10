import "server-only";
import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import type { Db, WithId } from "mongodb";
import clientPromise from "@/lib/db/mongodb";
import { CLIENT_SESSION_EXPIRY_HOURS, validateClientSession, type ClientTokenPayload } from "@/lib/auth/client-auth";
import { checkGuessLimit, clientIpHash, recordFailedGuess, tooManyTriesResponse } from "@/lib/access/guess-limit";
import { accessCodeTagMatches } from "@/lib/access/access-code";
import type { ClientProject } from "@/types/client-portal";

/**
 * The one access check for the public client-portal API (`/api/client-portal/[projectId]/...`).
 *
 * The portal page (`app/portal/[projectId]/page.tsx`) proves the project's access code once at
 * `/authenticate`, which stores a session (lib/auth/client-auth.ts: a signed JWT plus a
 * `client_sessions` row, 72 hours) and sets it as an httpOnly cookie. Every route that reads or
 * changes the project then calls `requirePortalSession` before it writes, emails or records
 * anything: the token must verify (HS256 only), its session row must be unexpired and belong to
 * this project, and the token's code tag must match the project's current access code. So a new
 * code ends every session opened with the old one, even one written after the admin route
 * deleted the project's sessions (an /authenticate that read the old code just before the change).
 *
 * The cookie's path is `/api/client-portal`, the prefix of every route that reads it. Until
 * 2026-12-09 it was `/portal/[projectId]`, the page's path, so the browser never sent it to the
 * API: the routes could not have checked it, and none of the writes did.
 *
 * One cookie per project, named from a hash of the projectId (a projectId is built from the
 * client's name, which may hold characters a cookie name or path cannot), so signing in to a
 * second project does not sign the client out of the first.
 *
 * A project whose `settings.requirePassword` is off is public, like a public gallery: anyone with
 * the link already sees all of it, so these routes need no session for it.
 *
 * A token that is present but does not open this project counts as a failed guess
 * (lib/access/guess-limit.ts) and its cookie is cleared, so a stale cookie costs one failure, not
 * one per page load. No cookie at all is not a guess.
 */

export const PORTAL_COOKIE_PATH = "/api/client-portal";

export function portalSessionCookieName(projectId: string): string {
  return `portal-session-${createHash("sha256").update(projectId, "utf8").digest("hex").slice(0, 16)}`;
}

export type ProjectDoc = WithId<ClientProject>;

export type ProjectLoad = { ok: true; db: Db; project: ProjectDoc } | { ok: false; response: NextResponse };

/** Past `expiresAt` means gone, for every portal route. */
export function isProjectExpired(project: Pick<ClientProject, "expiresAt">): boolean {
  return Boolean(project.expiresAt) && new Date(project.expiresAt as Date) < new Date();
}

/** Loads the project and the database handle, or the 404 / 410 response to send instead. */
export async function loadProject(projectId: string): Promise<ProjectLoad> {
  const client = await clientPromise;
  const db = client.db("bam_portfolio");
  const project = await db.collection<ClientProject>("client_projects").findOne({ projectId });

  if (!project) {
    return { ok: false, response: NextResponse.json({ error: "Project not found" }, { status: 404 }) };
  }
  if (isProjectExpired(project)) {
    return { ok: false, response: NextResponse.json({ error: "This project link has expired" }, { status: 410 }) };
  }
  return { ok: true, db, project };
}

export function signInRequiredResponse(): NextResponse {
  return NextResponse.json({ error: "Enter your access code to continue." }, { status: 401 });
}

export function setPortalSessionCookie(response: NextResponse, projectId: string, token: string): void {
  response.cookies.set(portalSessionCookieName(projectId), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: CLIENT_SESSION_EXPIRY_HOURS * 60 * 60,
    path: PORTAL_COOKIE_PATH,
  });
}

export function clearPortalSessionCookie(response: NextResponse, projectId: string): void {
  response.cookies.set(portalSessionCookieName(projectId), "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: PORTAL_COOKIE_PATH,
  });
}

export type PortalSessionCheck =
  /** `session` is null for a public project. */
  | { ok: true; session: ClientTokenPayload | null }
  | { ok: false; reason: "missing" | "invalid" | "limited"; response: NextResponse };

/** The session check alone, for a project already loaded. See the module comment. */
export async function checkPortalSession(
  request: NextRequest,
  db: Db,
  project: Pick<ClientProject, "projectId" | "settings" | "accessCode">
): Promise<PortalSessionCheck> {
  if (!project.settings?.requirePassword) return { ok: true, session: null };

  const projectId = project.projectId;
  const token = request.cookies.get(portalSessionCookieName(projectId))?.value;
  if (!token) return { ok: false, reason: "missing", response: signInRequiredResponse() };

  const session = await validateClientSession(db, token);
  if (session && session.projectId === projectId && accessCodeTagMatches(session.codeTag, project.accessCode)) {
    return { ok: true, session };
  }

  const resource = { kind: "portal" as const, id: projectId };
  const ipHash = clientIpHash(request);
  const limit = await checkGuessLimit(db, resource, ipHash);
  if (limit.limited) {
    const response = tooManyTriesResponse(limit);
    clearPortalSessionCookie(response, projectId);
    return { ok: false, reason: "limited", response };
  }
  await recordFailedGuess(db, resource, ipHash);
  const response = signInRequiredResponse();
  clearPortalSessionCookie(response, projectId);
  return { ok: false, reason: "invalid", response };
}

export type PortalAccess =
  | { ok: true; db: Db; project: ProjectDoc; session: ClientTokenPayload | null }
  | { ok: false; response: NextResponse };

/**
 * 404 when the project does not exist, 410 when it has expired, 401 when it is protected and the
 * request carries no session for it (429 instead while the guess limit holds). On success, the
 * caller gets the project it may act on.
 */
export async function requirePortalSession(request: NextRequest, projectId: string): Promise<PortalAccess> {
  const loaded = await loadProject(projectId);
  if (!loaded.ok) return loaded;

  const check = await checkPortalSession(request, loaded.db, loaded.project);
  if (!check.ok) return { ok: false, response: check.response };
  return { ...loaded, session: check.session };
}
