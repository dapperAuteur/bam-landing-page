import { describe, expect, it } from "vitest";
import {
  AUDIENCE_OPTIONS,
  BUDGET_OPTIONS,
  FIELD_LIMITS,
  RECORDING_OPTIONS,
  REQUEST_TYPE_OPTIONS,
  SETTING_OPTIONS,
  SPEAKING_FORM_TYPE,
  SPEAKING_INBOX_PRIORITY,
  SPEAKING_REPLY_PROMISE,
  UNPAID_VENUES,
  listInWords,
  optionLabel,
  validateSpeakingRequest,
  type SpeakingRequestBody,
} from "../forms/speakingRequest";

/**
 * The /speaking form validates in the browser (so the visitor sees problems next to the
 * fields) and again on the server (so a hand-made POST cannot skip it). Both call this one
 * function, so these tests pin the rules for both sides.
 */

function validBody(overrides: Partial<SpeakingRequestBody> = {}): SpeakingRequestBody {
  return {
    name: "Sam Host",
    email: "sam@example.com",
    organization: "The Example Show",
    requestType: "podcast",
    topic: "Testing AI agents",
    formatAndLength: "45-minute interview",
    dates: "Any Tuesday in March",
    setting: "online",
    location: "",
    audienceSize: "200_1000",
    recording: "recorded_shareable",
    budget: "honorarium",
    budgetDetails: "$300",
    link: "https://example.com/show",
    message: "We would love to have you on to talk about evals.",
    consent: true,
    ...overrides,
  };
}

describe("validateSpeakingRequest", () => {
  it("accepts a complete request", () => {
    expect(validateSpeakingRequest(validBody())).toEqual({ ok: true, errors: {} });
  });

  it("accepts a request with only the required fields", () => {
    const result = validateSpeakingRequest({
      name: "Sam Host",
      email: "sam@example.com",
      organization: "The Example Show",
      requestType: "meetup",
      setting: "online",
      message: "Short but long enough.",
      consent: true,
    });
    expect(result.ok).toBe(true);
  });

  it("names every missing required field", () => {
    const result = validateSpeakingRequest({});
    expect(result.ok).toBe(false);
    expect(Object.keys(result.errors).sort()).toEqual(
      ["consent", "email", "message", "name", "organization", "requestType", "setting"].sort()
    );
  });

  it("accepts every listed kind of show or event, and nothing else", () => {
    for (const option of REQUEST_TYPE_OPTIONS) {
      expect(validateSpeakingRequest(validBody({ requestType: option.value })).ok).toBe(true);
    }
    const result = validateSpeakingRequest(validBody({ requestType: "keynote" }));
    expect(result.errors.requestType).toBeDefined();
  });

  it("covers the kinds of show the page promises", () => {
    expect(REQUEST_TYPE_OPTIONS.map((option) => option.value)).toEqual([
      "podcast",
      "youtube_video",
      "livestream",
      "conference",
      "meetup",
      "workshop",
      "panel",
      "school_library",
      "museum",
      "corporate_event",
      "other",
    ]);
  });

  it("rejects an invalid email", () => {
    expect(validateSpeakingRequest(validBody({ email: "not-an-email" })).errors.email).toBeDefined();
    expect(validateSpeakingRequest(validBody({ email: "a b@example.com" })).errors.email).toBeDefined();
  });

  it("rejects every address the WitUS Inbox schema would reject", () => {
    // Each of these passed the old loose pattern, then failed the Inbox's zod email check,
    // so the visitor got a 502 and the request never reached the Inbox.
    for (const email of [
      "sam@example.c", // one-letter top-level domain
      "sa%m@example.com", // character outside the Inbox's allowed set
      "sa<m@example.com", // stripped later, so the rate limiter and the Inbox saw different strings
      "sam@exa_mple.com", // underscore in the domain
      ".sam@example.com", // leading dot
      "sa..m@example.com", // two dots in a row
      "sam@-example.com", // domain label starting with a hyphen
    ]) {
      expect(validateSpeakingRequest(validBody({ email })).errors.email, email).toBeDefined();
    }
  });

  it("still accepts ordinary addresses the Inbox accepts", () => {
    for (const email of [
      "sam@example.com",
      "Sam.Host@Example.co.uk",
      "o'brien+shows@example.org",
      "first_last-1@sub.example.io",
    ]) {
      expect(validateSpeakingRequest(validBody({ email })).ok, email).toBe(true);
    }
  });

  it("measures text after the characters the server strips", () => {
    // "<<" is two characters typed but nothing once `<` and `>` are removed, and the Inbox
    // needs a non-empty submitter name.
    const result = validateSpeakingRequest(
      validBody({ name: "<<", organization: "<>", message: "<<<<<<<<<<<<", setting: "hybrid", location: "<>" })
    );
    expect(Object.keys(result.errors).sort()).toEqual(["location", "message", "name", "organization"]);
  });

  it("requires a city or venue for in-person and hybrid events only", () => {
    expect(validateSpeakingRequest(validBody({ setting: "online", location: "" })).ok).toBe(true);
    for (const setting of ["in_person", "hybrid"]) {
      const missing = validateSpeakingRequest(validBody({ setting, location: "   " }));
      expect(missing.errors.location).toBeDefined();
      expect(validateSpeakingRequest(validBody({ setting, location: "Indianapolis" })).ok).toBe(true);
    }
  });

  it("rejects a setting that is not listed", () => {
    expect(validateSpeakingRequest(validBody({ setting: "moon" })).errors.setting).toBeDefined();
    for (const option of SETTING_OPTIONS) {
      expect(
        validateSpeakingRequest(validBody({ setting: option.value, location: "Chicago" })).ok
      ).toBe(true);
    }
  });

  it("allows the optional choices to be blank, but not unknown", () => {
    const blank = validateSpeakingRequest(validBody({ audienceSize: "", recording: "", budget: "" }));
    expect(blank.ok).toBe(true);

    const unknown = validateSpeakingRequest(
      validBody({ audienceSize: "huge", recording: "maybe", budget: "lots" })
    );
    expect(unknown.errors.audienceSize).toBeDefined();
    expect(unknown.errors.recording).toBeDefined();
    expect(unknown.errors.budget).toBeDefined();

    for (const [field, options] of [
      ["audienceSize", AUDIENCE_OPTIONS],
      ["recording", RECORDING_OPTIONS],
      ["budget", BUDGET_OPTIONS],
    ] as const) {
      for (const option of options) {
        expect(validateSpeakingRequest(validBody({ [field]: option.value })).ok).toBe(true);
      }
    }
  });

  it("accepts a bare hostname as a link and rejects text that is not one", () => {
    expect(validateSpeakingRequest(validBody({ link: "example.com/show" })).ok).toBe(true);
    expect(validateSpeakingRequest(validBody({ link: "my show" })).errors.link).toBeDefined();
    expect(validateSpeakingRequest(validBody({ link: "" })).ok).toBe(true);
  });

  it("enforces the length limits", () => {
    const tooLong = (n: number) => "x".repeat(n + 1);
    const result = validateSpeakingRequest(
      validBody({
        name: tooLong(FIELD_LIMITS.name.max),
        organization: tooLong(FIELD_LIMITS.organization.max),
        topic: tooLong(FIELD_LIMITS.topic.max),
        formatAndLength: tooLong(FIELD_LIMITS.formatAndLength.max),
        dates: tooLong(FIELD_LIMITS.dates.max),
        budgetDetails: tooLong(FIELD_LIMITS.budgetDetails.max),
        link: `https://example.com/${tooLong(FIELD_LIMITS.link.max)}`,
        message: tooLong(FIELD_LIMITS.message.max),
      })
    );
    expect(Object.keys(result.errors).sort()).toEqual(
      ["budgetDetails", "dates", "formatAndLength", "link", "message", "name", "organization", "topic"].sort()
    );
  });

  it("requires a message of at least the minimum length", () => {
    expect(validateSpeakingRequest(validBody({ message: "short" })).errors.message).toBeDefined();
  });

  it("requires consent to be exactly true", () => {
    for (const consent of [false, "true", "on", 1, undefined]) {
      expect(validateSpeakingRequest(validBody({ consent })).errors.consent).toBeDefined();
    }
  });

  it("treats non-string values as empty instead of throwing", () => {
    const result = validateSpeakingRequest(
      validBody({ name: 42, email: { a: 1 }, requestType: ["podcast"], message: null })
    );
    expect(result.errors.name).toBeDefined();
    expect(result.errors.email).toBeDefined();
    expect(result.errors.requestType).toBeDefined();
    expect(result.errors.message).toBeDefined();
  });

  it("writes every error message without dashes or exclamation points", () => {
    const result = validateSpeakingRequest({ consent: false, link: "x", setting: "hybrid" });
    for (const message of Object.values(result.errors)) {
      expect(message).not.toMatch(/[\u2013\u2014!]/);
    }
  });
});

describe("speaking request constants", () => {
  it("tags Inbox submissions apart from guest-speaker, hire and partner", () => {
    expect(SPEAKING_FORM_TYPE).toBe("speaking-invite");
    expect(["guest-speaker", "hire", "partner", "client-intake"]).not.toContain(SPEAKING_FORM_TYPE);
  });

  it("looks up option labels, falling back to the raw value", () => {
    expect(optionLabel(REQUEST_TYPE_OPTIONS, "school_library")).toBe("School or library");
    expect(optionLabel(REQUEST_TYPE_OPTIONS, "unknown")).toBe("unknown");
  });

  it("keeps option labels free of dashes and exclamation points", () => {
    const all = [
      ...REQUEST_TYPE_OPTIONS,
      ...SETTING_OPTIONS,
      ...AUDIENCE_OPTIONS,
      ...RECORDING_OPTIONS,
      ...BUDGET_OPTIONS,
    ];
    for (const option of all) {
      expect(option.label).not.toMatch(/[\u2013\u2014!]/);
    }
  });

  it("sends invitations to the Inbox at high priority, so they trigger its SMS alert", () => {
    expect(SPEAKING_INBOX_PRIORITY).toBe("high");
  });

  it("promises a reply within two business days", () => {
    expect(SPEAKING_REPLY_PROMISE).toBe("within two business days");
  });

  it("lists only the mission venues from the approved unpaid rule (rubric Part B2 rule 3)", () => {
    expect([...UNPAID_VENUES]).toEqual([
      "schools",
      "public libraries",
      "museums",
      "nonprofits",
      "free community meetups",
    ]);
    expect(listInWords(UNPAID_VENUES)).toBe(
      "schools, public libraries, museums, nonprofits and free community meetups"
    );
    // No fee figures and none of the private rules (job search, reach, doors to paid work).
    const published = listInWords(UNPAID_VENUES);
    expect(published).not.toMatch(/\$|\d/);
    expect(published).not.toMatch(/job|recording|reach|paid work|sponsor/i);
  });

  it("joins short lists in words", () => {
    expect(listInWords([])).toBe("");
    expect(listInWords(["schools"])).toBe("schools");
    expect(listInWords(["schools", "museums"])).toBe("schools and museums");
  });
});
