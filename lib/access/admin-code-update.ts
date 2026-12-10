import "server-only";
import { NextResponse } from "next/server";
import type { Collection, Document, Filter } from "mongodb";
import { accessCodeError, normalizeAccessCode } from "@/lib/access/rules";

/**
 * The code rule (lib/access/rules.ts) for an admin update that `$set`s fields from the request
 * body: the gallery PUT, the gallery photos PUT and the project PUT.
 *
 * Field names with a dot or a leading `$` are refused first. `$set` applies `settings.requirePassword`
 * below the `settings` field this check reads, so before 2026-12-09 a body of
 * `{ "settings.requirePassword": true }` turned on Require Password with no code, and the gallery
 * photos PUT (`$set` of the whole body, no check at all) saved any code, however short.
 */

export type CodeUpdateCheck = { ok: true; codeChanged: boolean } | { ok: false; response: NextResponse };

const badRequest = (error: string): CodeUpdateCheck => ({
  ok: false,
  response: NextResponse.json({ error }, { status: 400 }),
});

/** Field names `$set` would read as a path below another field, or as an operator. */
export function unsafeFieldNames(update: Record<string, unknown>): string[] {
  return Object.keys(update).filter((key) => key.includes(".") || key.startsWith("$"));
}

/**
 * Checks `updateData` (the body, minus the fields the route drops) before the route `$set`s it,
 * and trims the code in place. `codeChanged` says whether the stored code will change.
 */
export async function checkAccessCodeUpdate<T extends Document>(
  collection: Collection<T>,
  filter: Filter<T>,
  updateData: Record<string, unknown>,
  notFoundMessage: string
): Promise<CodeUpdateCheck> {
  if (unsafeFieldNames(updateData).length > 0) {
    return badRequest("Field names cannot contain a dot or start with $.");
  }

  const hasCode = Object.hasOwn(updateData, "accessCode");
  const hasSettings = Object.hasOwn(updateData, "settings");
  if (!hasCode && !hasSettings) return { ok: true, codeChanged: false };

  if (hasSettings && (typeof updateData.settings !== "object" || updateData.settings === null || Array.isArray(updateData.settings))) {
    return badRequest("Settings must be an object");
  }

  const existing = await collection.findOne(filter, { projection: { accessCode: 1, settings: 1 } });
  if (!existing) {
    return { ok: false, response: NextResponse.json({ error: notFoundMessage }, { status: 404 }) };
  }

  // A new or changed code needs MIN_ACCESS_CODE_LENGTH characters; an unchanged one passes at any
  // length, so an older gallery's or project's client keeps the code they have.
  const previous = normalizeAccessCode(existing.accessCode) ?? "";
  const next = hasCode ? normalizeAccessCode(updateData.accessCode) : previous;
  if (next === null) return badRequest("Access code must be text");

  const settings = (hasSettings ? updateData.settings : existing.settings) as { requirePassword?: unknown } | undefined;
  const codeError = accessCodeError({ previous, next, requirePassword: Boolean(settings?.requirePassword) });
  if (codeError) return badRequest(codeError);

  if (hasCode) updateData.accessCode = next;
  return { ok: true, codeChanged: hasCode && next !== previous };
}
