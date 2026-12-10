import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import type { Db } from "mongodb";
import {
  checkGuessLimit,
  clientIpHash,
  recordFailedGuess,
  tooManyTriesResponse,
  type GuessResource,
} from "@/lib/access/guess-limit";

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
 * - the wrong code: the failure is recorded, then 401;
 * - the right code: ok.
 */
export async function checkAccessCode(
  db: Db,
  resource: GuessResource,
  request: Pick<Request, "headers">,
  stored: unknown,
  given: unknown
): Promise<CodeCheck> {
  if (!isPresentedCode(given)) return { ok: false, response: invalidCodeResponse() };

  const ipHash = clientIpHash(request);
  const limit = await checkGuessLimit(db, resource, ipHash);
  if (limit.limited) return { ok: false, response: tooManyTriesResponse(limit) };

  if (accessCodeMatches(stored, given)) return { ok: true };

  await recordFailedGuess(db, resource, ipHash);
  return { ok: false, response: invalidCodeResponse() };
}
