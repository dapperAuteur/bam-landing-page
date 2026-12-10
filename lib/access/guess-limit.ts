import "server-only";
import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import type { Db } from "mongodb";
import { getClientIp } from "@/lib/utils/client";

/**
 * A limit on wrong access-code guesses, shared by the client galleries and the client portal.
 *
 * Access codes are typed by people, and older ones can be short, so an unlimited endpoint that
 * answers "wrong" or "right" is enough to find one by trying. Every place that checks a code or a
 * portal session records each failure here, and every code check asks first whether the caller
 * has failed too often:
 *
 * - MAX_FAILURES_PER_IP (10) failures from one IP on one gallery or project within 15 minutes.
 *   A client who mistypes a few times never gets near it; a script stops after 10 tries.
 * - MAX_FAILURES_PER_RESOURCE (50) failures on one gallery or project from all IPs within an hour.
 *   Slows guessing spread across many IPs, and bounds the damage if the IP header can be forged,
 *   since the per-IP count is only as good as `x-forwarded-for`.
 *
 * While either limit is reached, the check answers 429 without comparing the code, so even the
 * right code waits for the window to pass, and nothing more is recorded (the window can run out).
 * A success never clears failures, so one person's right code does not reset anyone else's count.
 * The price: someone who sends 50 wrong codes for a gallery holds its real client off for up to an
 * hour.
 *
 * Rows live in `access_attempts`: { kind, resourceId, ipHash, at }. The queries filter by time
 * window themselves, so the counts are right even before the TTL index exists; the index
 * (scripts/ensure-access-attempt-indexes.mjs) only deletes old rows. The code creates no indexes,
 * like lib/utils/download-rate-limit.ts.
 */

export const ACCESS_ATTEMPTS_COLLECTION = "access_attempts";

export const PER_IP_WINDOW_MS = 15 * 60 * 1000;
export const MAX_FAILURES_PER_IP = 10;
export const PER_RESOURCE_WINDOW_MS = 60 * 60 * 1000;
export const MAX_FAILURES_PER_RESOURCE = 50;

/** Rows older than the longest window count for nothing; the TTL index deletes them after this. */
export const ACCESS_ATTEMPT_TTL_SECONDS = PER_RESOURCE_WINDOW_MS / 1000;

export type GuessResourceKind = "gallery" | "portal";

export interface GuessResource {
  kind: GuessResourceKind;
  /** galleryId or projectId */
  id: string;
}

export interface AccessAttempt {
  kind: GuessResourceKind;
  resourceId: string;
  ipHash: string;
  at: Date;
}

export type GuessLimit =
  | { limited: false }
  | { limited: true; scope: "ip" | "resource"; retryAfterSeconds: number; message: string };

const PER_IP_MESSAGE = "Too many tries. Wait 15 minutes, then try again.";
const PER_RESOURCE_MESSAGE = "Too many tries on this link. Wait an hour, then try again.";

// The raw IP is never stored. Rows hold an HMAC-SHA256 of it, keyed with a key derived from the
// server's JWT secret, so a copy of the table cannot be reversed by hashing all 4.3 billion IPv4
// addresses. The same IP always gives the same hash while the secret stays the same, which is all
// the counting needs; rotating the secret only resets counts that expire within the hour anyway.
let cachedKey: { secret: string; key: Buffer } | null = null;

function ipHashKey(): Buffer {
  const secret = process.env.JWT_SECRET || process.env.NEXTAUTH_SECRET || "";
  if (!cachedKey || cachedKey.secret !== secret) {
    cachedKey = { secret, key: createHmac("sha256", secret).update("access-attempts:ip-hash:v1").digest() };
  }
  return cachedKey.key;
}

/** The hex HMAC-SHA256 of an IP address. */
export function hashIp(ip: string): string {
  return createHmac("sha256", ipHashKey()).update(ip, "utf8").digest("hex");
}

/** The hash of the request's client IP (first `x-forwarded-for` entry, see getClientIp). */
export function clientIpHash(request: Pick<Request, "headers">): string {
  return hashIp(getClientIp(request));
}

/** Answers whether `ipHash` (or everyone) has failed too often on `resource` to try again now. */
export async function checkGuessLimit(
  db: Db,
  resource: GuessResource,
  ipHash: string,
  now: Date = new Date()
): Promise<GuessLimit> {
  const attempts = db.collection<AccessAttempt>(ACCESS_ATTEMPTS_COLLECTION);
  const [fromThisIp, fromEveryone] = await Promise.all([
    attempts.countDocuments({
      kind: resource.kind,
      resourceId: resource.id,
      ipHash,
      at: { $gte: new Date(now.getTime() - PER_IP_WINDOW_MS) },
    }),
    attempts.countDocuments({
      kind: resource.kind,
      resourceId: resource.id,
      at: { $gte: new Date(now.getTime() - PER_RESOURCE_WINDOW_MS) },
    }),
  ]);

  if (fromThisIp >= MAX_FAILURES_PER_IP) {
    return { limited: true, scope: "ip", retryAfterSeconds: PER_IP_WINDOW_MS / 1000, message: PER_IP_MESSAGE };
  }
  if (fromEveryone >= MAX_FAILURES_PER_RESOURCE) {
    return {
      limited: true,
      scope: "resource",
      retryAfterSeconds: PER_RESOURCE_WINDOW_MS / 1000,
      message: PER_RESOURCE_MESSAGE,
    };
  }
  return { limited: false };
}

/** Records one failed code or session check. */
export async function recordFailedGuess(
  db: Db,
  resource: GuessResource,
  ipHash: string,
  now: Date = new Date()
): Promise<void> {
  await db.collection<AccessAttempt>(ACCESS_ATTEMPTS_COLLECTION).insertOne({
    kind: resource.kind,
    resourceId: resource.id,
    ipHash,
    at: now,
  });
}

/** The 429 a limited caller gets, with a plain message the client pages show as is. */
export function tooManyTriesResponse(limit: Extract<GuessLimit, { limited: true }>): NextResponse {
  return NextResponse.json(
    { error: limit.message },
    { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
  );
}
