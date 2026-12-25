import { afterEach, describe, expect, it, vi } from "vitest";

// authOptions imports the Mongo client, which connects at import time. The provider list is
// what this test reads, so the database is replaced with a promise that never resolves.
vi.mock("@/lib/db/mongodb", () => ({ default: new Promise(() => {}) }));

/**
 * The WitUS IdP signs ID tokens with EdDSA (its JWKS holds one Ed25519 key). NextAuth v4
 * defaults to RS256, so a provider without `id_token_signed_response_alg: "EdDSA"` fails
 * every callback with ?error=OAuthCallback. That is how "Sign in with WitUS" broke on this
 * site (BAM's report, 2026-12-25). This test keeps the line from being dropped.
 */
describe("WitUS provider", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("asks for EdDSA ID tokens when the WitUS client is configured", async () => {
    vi.stubEnv("WITUS_OIDC_CLIENT_ID", "witus-bam");
    vi.stubEnv("WITUS_OIDC_CLIENT_SECRET", "test-secret");
    const { authOptions } = await import("@/lib/auth/authOptions");
    const witus = authOptions.providers.find((p) => p.id === "witus") as
      | { client?: { id_token_signed_response_alg?: string } }
      | undefined;
    expect(witus).toBeDefined();
    expect(witus?.client?.id_token_signed_response_alg).toBe("EdDSA");
  });

  it("registers no WitUS provider without a client id, so the password form stands alone", async () => {
    vi.stubEnv("WITUS_OIDC_CLIENT_ID", "");
    const { authOptions } = await import("@/lib/auth/authOptions");
    expect(authOptions.providers.find((p) => p.id === "witus")).toBeUndefined();
    expect(authOptions.providers.find((p) => p.id === "credentials")).toBeDefined();
  });
});
