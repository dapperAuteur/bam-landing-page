import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { NextResponse } from "next/server";
import type { Db, ObjectId } from "mongodb";
import { getClientIp } from "@/lib/utils/client";
import { deriveAccessKey } from "@/lib/access/secret";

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
 * A code check reserves its row BEFORE it counts (`reserveGuess`): it writes the attempt, then
 * counts the rows, its own included. Counting first and writing after a wrong code (the first
 * version, 2026-12-09) let a burst of parallel guesses all read the same count and all be
 * compared. With the row written first, the k-th parallel guess counts at least k rows, so no more
 * than the limit are ever compared. A guess that is limited, or whose code is right, deletes its
 * row again; a wrong one leaves it as the recorded failure.
 *
 * "One IP" is one IPv4 address, or one IPv6 /64 (`ipBucket`): an IPv6 client usually holds a
 * whole /64, so counting single IPv6 addresses would let it change address on every guess.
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
// server's JWT secret (lib/access/secret.ts, which throws when there is none), so a copy of the
// table cannot be reversed by hashing all 4.3 billion IPv4 addresses. The same IP always gives the
// same hash while the secret stays the same, which is all the counting needs; rotating the secret
// only resets counts that expire within the hour anyway.
const IP_HASH_KEY_LABEL = "access-attempts:ip-hash:v1";

/** Anything that is not an IP address (no header, a garbled one) counts as this one bucket. */
const NOT_AN_IP = "unknown";

/** The eight 16-bit groups of a valid IPv6 address, as numbers. */
function ipv6Groups(ip: string): number[] {
  let text = ip;
  // A trailing dotted IPv4 part (::ffff:198.51.100.7) is the last two groups.
  const dotted = /(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(text);
  if (dotted) {
    const [a, b, c, d] = dotted.slice(1).map(Number);
    text = `${text.slice(0, dotted.index)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [head, tail] = text.split("::");
  const headGroups = head ? head.split(":") : [];
  const tailGroups = tail === undefined ? [] : tail ? tail.split(":") : [];
  const zeros = tail === undefined ? [] : Array(8 - headGroups.length - tailGroups.length).fill("0");
  return [...headGroups, ...zeros, ...tailGroups].map((group) => parseInt(group, 16));
}

/**
 * The bucket an address is counted in: an IPv4 address as is, an IPv4-mapped IPv6 address as its
 * IPv4 address, any other IPv6 address as its /64 (`2001:db8:1:2::/64`), and anything else as
 * NOT_AN_IP. Brackets, a port and an IPv6 zone are dropped first.
 */
export function ipBucket(raw: string): string {
  let ip = raw.trim().toLowerCase();
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(ip);
  if (bracketed) ip = bracketed[1];
  else if (/^[\d.]+:\d+$/.test(ip)) ip = ip.slice(0, ip.lastIndexOf(":"));
  const zone = ip.indexOf("%");
  if (zone >= 0) ip = ip.slice(0, zone);

  const version = isIP(ip);
  if (version === 4) return ip;
  if (version !== 6) return NOT_AN_IP;

  const groups = ipv6Groups(ip);
  if (groups.length !== 8 || groups.some((group) => !Number.isInteger(group) || group < 0 || group > 0xffff)) {
    return NOT_AN_IP;
  }
  if (groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff) {
    return [groups[6] >> 8, groups[6] & 0xff, groups[7] >> 8, groups[7] & 0xff].join(".");
  }
  return `${groups.slice(0, 4).map((group) => group.toString(16)).join(":")}::/64`;
}

/** The hex HMAC-SHA256 of an IP address's bucket (see ipBucket). */
export function hashIp(ip: string): string {
  return createHmac("sha256", deriveAccessKey(IP_HASH_KEY_LABEL)).update(ipBucket(ip), "utf8").digest("hex");
}

/** The hash of the request's client IP (first `x-forwarded-for` entry, see getClientIp). */
export function clientIpHash(request: Pick<Request, "headers">): string {
  return hashIp(getClientIp(request));
}

/** Rows from `ipHash`, and from everyone, on `resource` within each window. */
async function countAttempts(
  db: Db,
  resource: GuessResource,
  ipHash: string,
  now: Date
): Promise<{ fromThisIp: number; fromEveryone: number }> {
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
  return { fromThisIp, fromEveryone };
}

/** The limit for a caller with this many earlier failures (its own attempt not counted). */
function limitFor(fromThisIp: number, fromEveryone: number): GuessLimit {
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

/**
 * Answers whether `ipHash` (or everyone) has failed too often on `resource` to try again now.
 * Read-only, so two callers can both pass it at once: a code check uses reserveGuess instead.
 * The portal's session check uses this, since a session token cannot be guessed.
 */
export async function checkGuessLimit(
  db: Db,
  resource: GuessResource,
  ipHash: string,
  now: Date = new Date()
): Promise<GuessLimit> {
  const { fromThisIp, fromEveryone } = await countAttempts(db, resource, ipHash, now);
  return limitFor(fromThisIp, fromEveryone);
}

export type GuessReservation =
  | { limited: true; limit: Extract<GuessLimit, { limited: true }> }
  /** `release` deletes the reserved row: call it when the code was right. */
  | { limited: false; release: () => Promise<void> };

async function deleteAttempt(db: Db, id: ObjectId): Promise<void> {
  try {
    await db.collection<AccessAttempt>(ACCESS_ATTEMPTS_COLLECTION).deleteOne({ _id: id });
  } catch (error) {
    // A row left behind counts as one more failure until it ages out: never worth failing the
    // request over. The error name only, like every other log line here.
    console.error("access_attempts cleanup failed:", error instanceof Error ? error.name : "UnknownError");
  }
}

/**
 * Writes one attempt, then counts (see the module comment). Limited: the row is deleted again and
 * the caller answers 429 without comparing. Not limited: the caller compares, calls `release` if
 * the code was right, and leaves the row as the recorded failure if it was wrong. A database error
 * on the write or the count throws, so the caller answers 500 and compares nothing.
 */
export async function reserveGuess(
  db: Db,
  resource: GuessResource,
  ipHash: string,
  now: Date = new Date()
): Promise<GuessReservation> {
  const { insertedId } = await db.collection<AccessAttempt>(ACCESS_ATTEMPTS_COLLECTION).insertOne({
    kind: resource.kind,
    resourceId: resource.id,
    ipHash,
    at: now,
  });
  const { fromThisIp, fromEveryone } = await countAttempts(db, resource, ipHash, now);
  // The counts include this attempt's own row.
  const limit = limitFor(fromThisIp - 1, fromEveryone - 1);
  if (limit.limited) {
    await deleteAttempt(db, insertedId);
    return { limited: true, limit };
  }
  return { limited: false, release: () => deleteAttempt(db, insertedId) };
}

/** Records one failed session check (a code check records through reserveGuess). */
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
