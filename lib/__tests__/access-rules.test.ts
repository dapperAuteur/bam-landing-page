import { afterEach, describe, expect, it } from "vitest";
import {
  ACCESS_CODE_ALPHABET,
  MIN_ACCESS_CODE_LENGTH,
  accessCodeError,
  generateAccessCode,
  normalizeAccessCode,
} from "@/lib/access/rules";
import {
  ACCESS_ATTEMPTS_COLLECTION,
  ACCESS_ATTEMPT_TTL_SECONDS,
  PER_IP_WINDOW_MS,
  PER_RESOURCE_WINDOW_MS,
  hashIp,
} from "@/lib/access/guess-limit";
import {
  ACCESS_ATTEMPT_INDEXES,
  COLLECTION,
  DATABASE,
  TTL_SECONDS,
  parseArgs,
  planIndexes,
} from "../../scripts/lib/access-attempt-indexes.mjs";

/**
 * The pieces of the access-code rules that need no route: the 8-character minimum for new codes,
 * the code generator, the keyed IP hash, and the index specs that
 * scripts/ensure-access-attempt-indexes.mjs creates.
 */

describe("accessCodeError", () => {
  it("refuses a new code under 8 characters", () => {
    expect(accessCodeError({ previous: "", next: "seven77", requirePassword: true })).toMatch(/at least 8/);
    expect(accessCodeError({ previous: "", next: "seven77", requirePassword: false })).toMatch(/at least 8/);
    expect(accessCodeError({ previous: "", next: "eight888", requirePassword: true })).toBeNull();
  });

  it("refuses a changed code under 8 characters", () => {
    expect(accessCodeError({ previous: "old-code-1", next: "short", requirePassword: true })).toMatch(/at least 8/);
  });

  it("keeps an unchanged older code at any length", () => {
    expect(accessCodeError({ previous: "abc", next: "abc", requirePassword: true })).toBeNull();
  });

  it("allows an empty code only with Require Password off", () => {
    expect(accessCodeError({ previous: "", next: "", requirePassword: false })).toBeNull();
    expect(accessCodeError({ previous: "old-code-1", next: "", requirePassword: false })).toBeNull();
    expect(accessCodeError({ previous: "", next: "", requirePassword: true })).toMatch(/Require Password is on/);
  });
});

describe("normalizeAccessCode", () => {
  it("trims text and treats missing as empty", () => {
    expect(normalizeAccessCode("  harbor-lights  ")).toBe("harbor-lights");
    expect(normalizeAccessCode(undefined)).toBe("");
    expect(normalizeAccessCode(null)).toBe("");
  });

  it("returns null for anything that is not text", () => {
    expect(normalizeAccessCode(12345678)).toBeNull();
    expect(normalizeAccessCode(["harbor-lights"])).toBeNull();
  });
});

describe("generateAccessCode", () => {
  it("makes 10 characters from the alphabet with no look-alikes", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateAccessCode();
      expect(code).toHaveLength(10);
      expect(code.length).toBeGreaterThanOrEqual(MIN_ACCESS_CODE_LENGTH);
      expect(code.split("").every((c) => ACCESS_CODE_ALPHABET.includes(c))).toBe(true);
    }
    expect(ACCESS_CODE_ALPHABET).not.toMatch(/[ilo01]/);
  });

  it("does not repeat itself", () => {
    const codes = new Set(Array.from({ length: 500 }, () => generateAccessCode()));
    expect(codes.size).toBe(500);
  });
});

describe("hashIp", () => {
  const original = { jwt: process.env.JWT_SECRET, nextauth: process.env.NEXTAUTH_SECRET };
  afterEach(() => {
    if (original.jwt === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = original.jwt;
    if (original.nextauth === undefined) delete process.env.NEXTAUTH_SECRET;
    else process.env.NEXTAUTH_SECRET = original.nextauth;
  });

  it("refuses to hash with no secret, instead of an unkeyed hash anyone can reverse", () => {
    delete process.env.JWT_SECRET;
    delete process.env.NEXTAUTH_SECRET;
    expect(() => hashIp("198.51.100.7")).toThrow(/JWT_SECRET or NEXTAUTH_SECRET/);
    process.env.NEXTAUTH_SECRET = "test-only-secret-n";
    expect(hashIp("198.51.100.7")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("puts one IPv6 /64 in one bucket, and an IPv4-mapped address with its IPv4 address", () => {
    process.env.JWT_SECRET = "test-only-secret-a";
    expect(hashIp("2001:db8:1:2::1")).toBe(hashIp("2001:0DB8:0001:0002:ffff:0:0:9"));
    expect(hashIp("2001:db8:1:2::1")).not.toBe(hashIp("2001:db8:1:3::1"));
    expect(hashIp("::ffff:198.51.100.7")).toBe(hashIp("198.51.100.7"));
    expect(hashIp("::ffff:c633:6407")).toBe(hashIp("198.51.100.7"));
    expect(hashIp(" 198.51.100.7 ")).toBe(hashIp("198.51.100.7"));
    expect(hashIp("[2001:db8:1:2::1]:443")).toBe(hashIp("2001:db8:1:2::1"));
    expect(hashIp("198.51.100.7:51000")).toBe(hashIp("198.51.100.7"));
    expect(hashIp("fe80::1%en0")).toBe(hashIp("fe80::2"));
  });

  it("puts anything that is not an IP address in one bucket", () => {
    process.env.JWT_SECRET = "test-only-secret-a";
    const unknown = hashIp("unknown");
    for (const value of ["", "  ", "not-an-ip", "999.1.1.1", "<script>"]) expect(hashIp(value)).toBe(unknown);
  });

  it("is a stable hex digest that does not contain the address", () => {
    process.env.JWT_SECRET = "test-only-secret-a";
    const hash = hashIp("198.51.100.7");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashIp("198.51.100.7")).toBe(hash);
    expect(hashIp("198.51.100.8")).not.toBe(hash);
  });

  it("is keyed: another secret gives another hash, so a copied table cannot be reversed by hashing every IPv4 address", () => {
    process.env.JWT_SECRET = "test-only-secret-a";
    const first = hashIp("198.51.100.7");
    process.env.JWT_SECRET = "test-only-secret-b";
    expect(hashIp("198.51.100.7")).not.toBe(first);
  });
});

describe("access_attempts indexes (scripts/lib/access-attempt-indexes.mjs)", () => {
  it("matches the guess limit's collection and longest window", () => {
    expect(DATABASE).toBe("bam_portfolio");
    expect(COLLECTION).toBe(ACCESS_ATTEMPTS_COLLECTION);
    expect(TTL_SECONDS).toBe(ACCESS_ATTEMPT_TTL_SECONDS);
    expect(TTL_SECONDS * 1000).toBe(Math.max(PER_IP_WINDOW_MS, PER_RESOURCE_WINDOW_MS));
  });

  it("has an index for each of the two counts and one TTL index", () => {
    const keys = ACCESS_ATTEMPT_INDEXES.map((spec) => Object.keys(spec.key).join(","));
    expect(keys).toEqual(["kind,resourceId,ipHash,at", "kind,resourceId,at", "at"]);
    const ttl = ACCESS_ATTEMPT_INDEXES.filter((spec) => "expireAfterSeconds" in spec.options);
    expect(ttl).toHaveLength(1);
    expect(ttl[0].options.expireAfterSeconds).toBe(3600);
  });

  it("plans only what is missing, and reports a conflicting index instead of changing it", () => {
    expect(planIndexes([{ name: "_id_", key: { _id: 1 } }]).map((step) => step.action)).toEqual([
      "create",
      "create",
      "create",
    ]);

    const present = ACCESS_ATTEMPT_INDEXES.map((spec) => ({ key: spec.key, ...spec.options }));
    expect(planIndexes(present).map((step) => step.action)).toEqual(["present", "present", "present"]);

    const otherTtl = [{ name: "at_1", key: { at: 1 }, expireAfterSeconds: 60 }];
    const plan = planIndexes(otherTtl);
    expect(plan[2].action).toBe("conflict");
    expect(plan[2].detail).toContain("collMod");

    const nameTaken = [{ name: "resource_at", key: { something: 1 } }];
    expect(planIndexes(nameTaken)[1].action).toBe("conflict");
  });

  it("is a dry run unless --apply, and refuses any other argument", () => {
    expect(parseArgs([])).toEqual({ apply: false });
    expect(parseArgs(["--apply"])).toEqual({ apply: true });
    expect(parseArgs(["--aply"]).error).toMatch(/Unknown argument/);
  });
});
