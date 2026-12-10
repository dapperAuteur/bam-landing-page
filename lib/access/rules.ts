/**
 * Access-code rules and copy shared by the admin forms, the client pages and the server routes.
 * Client-safe: no Node modules, no database. The server-side checks live in
 * lib/access/access-code.ts and lib/access/guess-limit.ts.
 */

/**
 * The shortest code the admin routes accept when a code is created or changed. Codes saved
 * before this rule (2026-12-09) keep working at any length; the rule applies only to a new or
 * changed code, so no client loses access.
 */
export const MIN_ACCESS_CODE_LENGTH = 8;

/** The hint under every admin access-code field. */
export const ACCESS_CODE_HINT = `At least ${MIN_ACCESS_CODE_LENGTH} characters. Clients type it, so a generated code is easiest.`;

/**
 * Letters and digits a client cannot misread: no i, l, o, 0 or 1. Lowercase only, because the
 * code is case-sensitive and phones capitalize the first letter of a plain text field.
 */
export const ACCESS_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const GENERATED_ACCESS_CODE_LENGTH = 10;

/** A random code from ACCESS_CODE_ALPHABET, from the platform's CSPRNG (browser or Node). */
export function generateAccessCode(length = GENERATED_ACCESS_CODE_LENGTH): string {
  const alphabet = ACCESS_CODE_ALPHABET;
  // Rejection sampling: only bytes below the largest multiple of the alphabet size are used, so
  // every character is equally likely.
  const limit = 256 - (256 % alphabet.length);
  let code = "";
  while (code.length < length) {
    const bytes = new Uint8Array(length * 2);
    globalThis.crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length && code.length < length; i++) {
      if (bytes[i] < limit) code += alphabet[bytes[i] % alphabet.length];
    }
  }
  return code;
}

/**
 * A code as the admin routes store it: trimmed, because the client form trims what it sends.
 * `undefined` and `null` mean no code (""). Anything that is not a string returns null, which the
 * routes answer with 400.
 */
export function normalizeAccessCode(value: unknown): string | null {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") return null;
  return value.trim();
}

/**
 * The admin routes' rule for a code being saved; returns the message to show, or null when the
 * save may go ahead.
 *
 * - A new or changed code needs MIN_ACCESS_CODE_LENGTH characters. An unchanged code passes at
 *   any length, so editing an older gallery or project never forces a new code on its client.
 * - With Require Password on, the code may not be empty (nobody could ever open it). With it off,
 *   an empty code is fine: the gallery or portal is public.
 *
 * `previous` is the stored code ("" on create), `next` the normalized code being saved, and
 * `requirePassword` the setting as it will be after the save.
 */
export function accessCodeError(input: { previous: string; next: string; requirePassword: boolean }): string | null {
  const { previous, next, requirePassword } = input;
  if (next !== "" && next !== previous && next.length < MIN_ACCESS_CODE_LENGTH) {
    return `Access codes need at least ${MIN_ACCESS_CODE_LENGTH} characters.`;
  }
  if (requirePassword && next === "") {
    return `Require Password is on, so set an access code of at least ${MIN_ACCESS_CODE_LENGTH} characters, or turn Require Password off.`;
  }
  return null;
}

/** What a client sees after a 429 from a code check, when the response carries no message. */
export const TOO_MANY_TRIES_MESSAGE = "Too many tries. Wait 15 minutes, then try again.";

/** The message from a 429 response body, or the default one. */
export async function tooManyTriesMessage(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string") {
      return (data as { error: string }).error;
    }
  } catch {
    // No JSON body: use the default.
  }
  return TOO_MANY_TRIES_MESSAGE;
}
