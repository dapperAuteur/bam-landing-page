/**
 * The "invite me to your show or event" request (/speaking).
 *
 * Shared by the client form (validation as the visitor types and before submit) and the
 * server handler (validation for security), so both sides agree on the same rules. This
 * module must stay free of server-only imports: the client bundle imports it.
 *
 * Submissions go to the WitUS Inbox as form type `speaking-invite`, which keeps them apart
 * from `guest-speaker` (people offering to speak in the AMA series, the opposite direction)
 * and from `hire` / `partner`.
 */

/** The Inbox `form_type` for these submissions. Free text in the Inbox; no registration needed. */
export const SPEAKING_FORM_TYPE = "speaking-invite";

/** The reCAPTCHA v3 action the client signs and the server expects. */
export const SPEAKING_RECAPTCHA_ACTION = "speaking_submit";

/**
 * The Inbox priority for these submissions. "high" makes the WitUS Inbox send its SMS alert
 * (witus-inbox app/api/ingest/route.ts texts BAM on every high-priority row), because an
 * invitation often has a booking deadline. Hire and partner stay "normal".
 */
export const SPEAKING_INBOX_PRIORITY = "high" as const;

/**
 * How soon BAM replies to an invitation (BAM, 2026-12-08). One string, so the page, the
 * form and the API's confirmation cannot promise different things. Hire and partner keep
 * their own promise.
 */
export const SPEAKING_REPLY_PROMISE = "within two business days";

/**
 * The venues where BAM takes unpaid appearances, from the approved speaking rubric (witus
 * plans/45-speaking-opportunity-rubric.md, Part B2 rule 3, which also requires no ticket
 * price). Only this rule is public: the rubric's other unpaid rules and its fee table stay
 * private, so do not add them here.
 */
export const UNPAID_VENUES = [
  "schools",
  "public libraries",
  "museums",
  "nonprofits",
  "free community meetups",
] as const;

/** "a, b and c": the house style has no serial comma. */
export function listInWords(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export const REQUEST_TYPE_OPTIONS = [
  { value: "podcast", label: "Podcast" },
  { value: "youtube_video", label: "YouTube or video" },
  { value: "livestream", label: "Livestream" },
  { value: "conference", label: "Conference" },
  { value: "meetup", label: "Meetup" },
  { value: "workshop", label: "Workshop" },
  { value: "panel", label: "Panel" },
  { value: "school_library", label: "School or library" },
  { value: "museum", label: "Museum" },
  { value: "corporate_event", label: "Corporate event" },
  { value: "other", label: "Other" },
] as const;
export type RequestType = (typeof REQUEST_TYPE_OPTIONS)[number]["value"];

export const SETTING_OPTIONS = [
  { value: "online", label: "Online" },
  { value: "in_person", label: "In person" },
  { value: "hybrid", label: "Hybrid (in person and online)" },
] as const;
export type Setting = (typeof SETTING_OPTIONS)[number]["value"];

export const AUDIENCE_OPTIONS = [
  { value: "under_50", label: "Under 50" },
  { value: "50_200", label: "50 to 200" },
  { value: "200_1000", label: "200 to 1,000" },
  { value: "1000_10000", label: "1,000 to 10,000" },
  { value: "10000_plus", label: "More than 10,000" },
  { value: "unsure", label: "Not sure yet" },
] as const;
export type AudienceSize = (typeof AUDIENCE_OPTIONS)[number]["value"];

export const RECORDING_OPTIONS = [
  { value: "not_recorded", label: "Not recorded" },
  { value: "recorded_shareable", label: "Recorded, and I may share it and post clips" },
  { value: "recorded_limited", label: "Recorded, with limits on reuse (say more in your message)" },
  { value: "unsure", label: "Not sure yet" },
] as const;
export type Recording = (typeof RECORDING_OPTIONS)[number]["value"];

export const BUDGET_OPTIONS = [
  { value: "honorarium_and_travel", label: "Honorarium plus travel" },
  { value: "honorarium", label: "Honorarium (no travel needed)" },
  { value: "travel_only", label: "Travel costs only" },
  { value: "none", label: "No budget" },
  { value: "unsure", label: "Not sure yet" },
] as const;
export type Budget = (typeof BUDGET_OPTIONS)[number]["value"];

/** The fields the form posts. Every value arrives as untrusted input. */
export interface SpeakingRequestBody {
  name?: unknown;
  email?: unknown;
  organization?: unknown;
  requestType?: unknown;
  topic?: unknown;
  formatAndLength?: unknown;
  dates?: unknown;
  setting?: unknown;
  location?: unknown;
  audienceSize?: unknown;
  recording?: unknown;
  budget?: unknown;
  budgetDetails?: unknown;
  link?: unknown;
  message?: unknown;
  consent?: unknown;
  utm_source?: unknown;
  utm_campaign?: unknown;
  recaptchaToken?: unknown;
}

export const FIELD_LIMITS = {
  name: { min: 2, max: 120 },
  email: { max: 200 },
  organization: { min: 2, max: 160 },
  topic: { max: 200 },
  formatAndLength: { max: 160 },
  dates: { max: 120 },
  location: { max: 160 },
  budgetDetails: { max: 300 },
  link: { max: 500 },
  message: { min: 10, max: 4000 },
} as const;

export type SpeakingFieldErrors = Partial<Record<keyof SpeakingRequestBody, string>>;

/** A string field's trimmed value, or "" for anything that is not a string. */
export function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * A field's value exactly as the server sends it on: trimmed, with `<` and `>` removed.
 * Validation measures this value, not the raw one, so a name typed as "<<" cannot pass the
 * length check and then reach the Inbox empty (its schema needs a non-empty name).
 */
export function cleanText(value: unknown): string {
  return text(value).replace(/[<>]/g, "").trim();
}

// The WitUS Inbox ingest schema (witus-inbox app/api/ingest/route.ts) checks
// `submitter_email` with zod's `z.string().email()`, whose default pattern is
// `z.regexes.email` (zod 4). The site must accept nothing the Inbox rejects: an address
// that passes here but fails there turns into a 502 and a lost request instead of a
// "please enter a valid email" next to the field. Copied rather than imported so this
// module stays free of a zod dependency in the client bundle. If the Inbox schema changes,
// change this with it.
const EMAIL_PATTERN =
  /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

function isOption<T extends ReadonlyArray<{ value: string }>>(
  value: string,
  options: T
): value is T[number]["value"] {
  return options.some((option) => option.value === value);
}

/** True when the link parses as a URL once a bare hostname gets `https://`. */
function isValidLink(link: string): boolean {
  const candidate = /^https?:\/\//i.test(link) ? link : `https://${link}`;
  try {
    const url = new URL(candidate);
    return url.hostname.includes(".");
  } catch {
    return false;
  }
}

/**
 * Validate a request. Returns a plain-words message per bad field, keyed by the field name
 * the form uses, so the page can show each problem next to its field.
 */
export function validateSpeakingRequest(body: SpeakingRequestBody): {
  ok: boolean;
  errors: SpeakingFieldErrors;
} {
  const errors: SpeakingFieldErrors = {};

  const name = cleanText(body.name);
  if (name.length < FIELD_LIMITS.name.min) errors.name = "Please enter your name.";
  else if (name.length > FIELD_LIMITS.name.max)
    errors.name = `Keep your name under ${FIELD_LIMITS.name.max} characters.`;

  // Raw, not cleaned: the pattern rejects `<` and `>`, so a valid address is sent unchanged
  // and the rate limiter counts the same string the audit row stores.
  const email = text(body.email);
  if (!email) errors.email = "Please enter your email address.";
  else if (email.length > FIELD_LIMITS.email.max) errors.email = "That email address is too long.";
  else if (!EMAIL_PATTERN.test(email)) errors.email = "Please enter a valid email address.";

  const organization = cleanText(body.organization);
  if (organization.length < FIELD_LIMITS.organization.min)
    errors.organization = "Please enter the name of your show, event or organization.";
  else if (organization.length > FIELD_LIMITS.organization.max)
    errors.organization = `Keep this under ${FIELD_LIMITS.organization.max} characters.`;

  const requestType = text(body.requestType);
  if (!requestType) errors.requestType = "Please choose the kind of show or event.";
  else if (!isOption(requestType, REQUEST_TYPE_OPTIONS))
    errors.requestType = "Please choose one of the listed kinds of show or event.";

  const setting = text(body.setting);
  if (!setting) errors.setting = "Please choose online, in person or hybrid.";
  else if (!isOption(setting, SETTING_OPTIONS))
    errors.setting = "Please choose one of the listed settings.";

  const location = cleanText(body.location);
  if ((setting === "in_person" || setting === "hybrid") && !location)
    errors.location = "Please enter the city or venue.";
  else if (location.length > FIELD_LIMITS.location.max)
    errors.location = `Keep the location under ${FIELD_LIMITS.location.max} characters.`;

  const optionalText: Array<[keyof typeof FIELD_LIMITS & keyof SpeakingRequestBody, string]> = [
    ["topic", "the topic"],
    ["formatAndLength", "the format and length"],
    ["dates", "the dates"],
    ["budgetDetails", "the budget details"],
  ];
  for (const [field, label] of optionalText) {
    if (cleanText(body[field]).length > FIELD_LIMITS[field].max) {
      errors[field] = `Keep ${label} under ${FIELD_LIMITS[field].max} characters.`;
    }
  }

  const choices: Array<[keyof SpeakingRequestBody, ReadonlyArray<{ value: string }>]> = [
    ["audienceSize", AUDIENCE_OPTIONS],
    ["recording", RECORDING_OPTIONS],
    ["budget", BUDGET_OPTIONS],
  ];
  for (const [field, options] of choices) {
    const value = text(body[field]);
    if (value && !isOption(value, options)) {
      errors[field] = "Please choose one of the listed options.";
    }
  }

  const link = cleanText(body.link);
  if (link.length > FIELD_LIMITS.link.max) errors.link = "That link is too long.";
  else if (link && !isValidLink(link)) errors.link = "Please enter a valid web address.";

  const message = cleanText(body.message);
  if (message.length < FIELD_LIMITS.message.min)
    errors.message = `Please write at least ${FIELD_LIMITS.message.min} characters.`;
  else if (message.length > FIELD_LIMITS.message.max)
    errors.message = `Keep the message under ${FIELD_LIMITS.message.max} characters.`;

  if (body.consent !== true) {
    errors.consent = "Please agree to be contacted so I can reply.";
  }

  return { ok: Object.keys(errors).length === 0, errors };
}

/** The label for an option value, for display. Falls back to the raw value. */
export function optionLabel(
  options: ReadonlyArray<{ value: string; label: string }>,
  value: string
): string {
  return options.find((option) => option.value === value)?.label ?? value;
}
