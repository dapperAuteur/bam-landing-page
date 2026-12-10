import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import type { Db } from "mongodb";
import { clientIpHash, reserveGuess, tooManyTriesResponse, type GuessResource } from "@/lib/access/guess-limit";
import { deriveAccessKey } from "@/lib/access/secret";

/**
 * The one access-code check for the client galleries and the client portal: a constant-time
 * compare behind the guess limit in lib/access/guess-limit.ts.
 */

const INVALID_CODE = "Invalid access code";

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/** Constant-time comparison. A missing, empty or non-string value on either side never matches. */
export function accessCodeMatches(stored: unknown, given: unknown): boolean {
  if (typeof stored !== "string" || stored.trim() === "") return false;
  if (!isPresentedCode(given)) return false;
  // Hashing both sides gives equal-length buffers, so timingSafeEqual never throws and the
  // comparison time does not depend on how long the stored code is.
  return timingSafeEqual(sha256(stored), sha256(given));
}

/** A non-empty string: the only kind of value that is a guess. Nothing else can ever match. */
export function isPresentedCode(given: unknown): given is string {
  return typeof given === "string" && given.trim() !== "";
}

export function invalidCodeResponse(): NextResponse {
  return NextResponse.json({ error: INVALID_CODE }, { status: 401 });
}

export type CodeCheck = { ok: true } | { ok: false; response: NextResponse };

/**
 * Checks `given` against `stored` for one gallery or project:
 * - no code at all: 401, not counted (a page asking whether it is signed in is not a guess);
 * - too many recent failures from this IP, or on this resource: 429, without comparing;
 * - the wrong code: the failure stays recorded, then 401;
 * - the right code: ok, and nothing stays recorded.
 *
 * The attempt is written before the counts are read (reserveGuess), so parallel guesses cannot
 * all slip under the limit together.
 */
export async function checkAccessCode(
  db: Db,
  resource: GuessResource,
  request: Pick<Request, "headers">,
  stored: unknown,
  given: unknown
): Promise<CodeCheck> {
  if (!isPresentedCode(given)) return { ok: false, response: invalidCodeResponse() };

  const reservation = await reserveGuess(db, resource, clientIpHash(request));
  if (reservation.limited) return { ok: false, response: tooManyTriesResponse(reservation.limit) };

  if (accessCodeMatches(stored, given)) {
    await reservation.release();
    return { ok: true };
  }
  return { ok: false, response: invalidCodeResponse() };
}

/**
 * Ties a portal session to the access code it was opened with. The session token carries this
 * tag (an HMAC of the stored code under a key derived from the server secret, so the token
 * reveals nothing about the code), and every portal route compares it with the tag of the
 * project's current code: a new code ends every session opened with the old one, whichever route
 * or script changed it, and even a session written after the admin route's cleanup.
 */
const CODE_TAG_KEY_LABEL = "portal-session:code-tag:v1";

export function accessCodeTag(code: string): string {
  return createHmac("sha256", deriveAccessKey(CODE_TAG_KEY_LABEL)).update(code, "utf8").digest("hex");
}

/** Constant-time: does `tag` belong to `stored`? Never, when either is missing or empty. */
export function accessCodeTagMatches(tag: unknown, stored: unknown): boolean {
  if (typeof tag !== "string" || typeof stored !== "string" || stored.trim() === "") return false;
  const expected = Buffer.from(accessCodeTag(stored), "utf8");
  const actual = Buffer.from(tag, "utf8");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
