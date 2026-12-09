import { describe, expect, it } from "vitest";
import { INBOX_EMAIL_PATTERN, cleanText, isInboxEmail, normalizeEmail } from "../forms/inboxFields";
import { isValidEmail } from "../utils/client";

/**
 * Every form that forwards to the WitUS Inbox checks email with one pattern, a copy of zod
 * 4's `z.regexes.email` (the Inbox's `submitter_email: z.string().email()`, zod 4.3.6 in its
 * lockfile on 2026-12-08). These cases pin that behavior, so a site form never accepts an
 * address the Inbox then rejects.
 */

const ACCEPTED = [
  "sam@example.com",
  "Sam@Example.COM",
  "o'brien@example.com",
  "first.last+tag@mail.example.co.uk",
  "a_b-c@sub-domain.example.io",
];

const REJECTED = [
  "sam@example.c", // one-letter top-level domain: the old site check let this through
  "sam..x@example.com", // two dots in a row
  ".sam@example.com", // leading dot
  "sam.@example.com", // dot right before the @
  "sam@exa_mple.com", // underscore in the domain
  "sam@-example.com", // domain label starting with a hyphen
  "sam@example", // no top-level domain
  "sam@[203.0.113.7]", // address literal
  "<sam@example.com>", // angle brackets
  "sam smith@example.com",
  "",
];

describe("isInboxEmail", () => {
  it.each(ACCEPTED)("accepts %s", (email) => {
    expect(isInboxEmail(email)).toBe(true);
  });

  it.each(REJECTED)("rejects %j", (email) => {
    expect(isInboxEmail(email)).toBe(false);
  });

  it("is the zod 4 email pattern, character for character in meaning", () => {
    // zod 4.3.6 v4/core/regexes.js: the same pattern with `\-` and `\.` escaped inside the
    // character classes, which changes nothing.
    const zod =
      /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
    for (const email of [...ACCEPTED, ...REJECTED]) {
      expect(INBOX_EMAIL_PATTERN.test(email)).toBe(zod.test(email));
    }
  });
});

describe("isValidEmail (lib/utils/client)", () => {
  it("uses the Inbox's pattern, after trimming", () => {
    expect(isValidEmail("  sam@example.com  ")).toBe(true);
    // The old /^[^\s@]+@[^\s@]+\.[^\s@]+$/ check accepted every one of these.
    expect(isValidEmail("sam@example.c")).toBe(false);
    expect(isValidEmail("sam..x@example.com")).toBe(false);
    expect(isValidEmail("<sam@example.com>")).toBe(false);
  });
});

describe("cleanText and normalizeEmail", () => {
  it("trims, strips < and >, and trims again", () => {
    expect(cleanText("  The <b>Show</b>  ")).toBe("The bShow/b");
    expect(cleanText(" <<< ")).toBe("");
    expect(cleanText("< Sam >")).toBe("Sam");
  });

  it("turns anything that is not a string into an empty string", () => {
    for (const value of [undefined, null, 42, true, ["a"], { a: 1 }]) {
      expect(cleanText(value)).toBe("");
    }
  });

  it("normalizes an email to the string the audit row stores", () => {
    expect(normalizeEmail("  <Sam@Example.com> ")).toBe("sam@example.com");
    expect(normalizeEmail(undefined)).toBe("");
  });
});
