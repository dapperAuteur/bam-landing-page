import "server-only";
import { createHmac } from "node:crypto";

/**
 * The server secret behind client access: it keys the guess limit's IP hashes
 * (lib/access/guess-limit.ts), the portal session's code tag (lib/access/access-code.ts), and
 * signs portal session tokens (lib/auth/client-auth.ts). JWT_SECRET, or NEXTAUTH_SECRET when
 * JWT_SECRET is not set.
 *
 * With neither, this throws, in every environment, and there is no fallback key: an IP hash keyed
 * with an empty or published key can be reversed by hashing every IPv4 address, and a portal
 * token signed with one can be forged. Until a secret is set, protected galleries and portals
 * answer 500 (closed); public ones need no secret and keep working. The admin sign-in needs
 * NEXTAUTH_SECRET in production anyway.
 */
export function accessSecret(): string {
  const secret = process.env.JWT_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("Client access needs JWT_SECRET or NEXTAUTH_SECRET");
  return secret;
}

const derivedKeys = new Map<string, { secret: string; key: Buffer }>();

/**
 * A key for one purpose, derived from the secret: HMAC-SHA256(secret, label). Each purpose gets
 * its own label, so no two uses share a key. Recomputed when the secret changes.
 */
export function deriveAccessKey(label: string): Buffer {
  const secret = accessSecret();
  const cached = derivedKeys.get(label);
  if (cached && cached.secret === secret) return cached.key;
  const key = createHmac("sha256", secret).update(label).digest();
  derivedKeys.set(label, { secret, key });
  return key;
}
