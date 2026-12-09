// Where this site's MongoDB logs (database `bam_portfolio`) hold personal data written by the
// code before the 2026-12-09 logging fix (branch fix/remaining-forms-inbox-check), and how to
// remove it. Shared by scripts/log-pii-audit.mjs (read-only counts) and
// scripts/log-pii-redact.mjs (dry run unless --apply).
//
// Each collection lists the dotted fields to $unset. Nothing else in a row is touched: the
// event, status, reason, form type, counts and timestamps stay, because the admin dashboards
// (contact, guest-speaker and education stats, /admin/logs) count those rows by status and day.
//
// Field sources, read from the code at origin/main a7265a5:
//   system_logs   lib/logging/logger.ts copied ipAddress/userAgent into metadata whenever a call
//                 site passed `request`; lib/logging/app-logger.ts also wrote them top-level.
//                 Call sites put email, userEmail, userName, name, clientEmail, notes and url
//                 in metadata; analytics events copied their properties (clientEmail, note,
//                 ipAddress, userAgent) into metadata too, and a failed analytics write logged
//                 the whole properties object as metadata.properties.
//   auth_logs     lib/logging/authLogger.ts: email, ipAddress, userAgent on every row. Its only
//                 caller, authenticateUser in lib/auth/auth-utils.ts, logged an event only when
//                 given a `request`, and no route ever passed one, so this collection is likely
//                 empty; it is listed so the audit can confirm that.
//   contact_logs  lib/logging/contact-logger.ts: email, ipAddress, userAgent, formData.name,
//                 formData.email.
//   education_logs lib/logging/education-logger.ts: the same plus the school, district, city,
//                 state and country in formData.
//   guest_speaker_logs app/api/guest-speaker/route.ts: name, email, ipAddress, userAgent (all
//                 since 4e88cee, 2026-01-15), and on a submission missing a required field the
//                 whole request body in metadata.body (4e88cee until cc86e0c, 2026-05-20).
//   workout_feedback_logs app/api/workout-feedback/route.ts: email, ipAddress (userAgent in
//                 the type, never written, listed for safety).
//   analytics_events lib/logging/logger.ts AnalyticsLogger: properties.ipAddress and
//                 properties.userAgent when a caller passed `request` (portal views),
//                 properties.email from authLogger's sign-in events, and properties.userEmail
//                 from the user_* helpers (neither had a live caller; listed for safety), and
//                 the client portal's properties.clientEmail on every portal event (from
//                 ad1ef07, 2026-02-28) plus the client's properties.note on a proposal
//                 response. Since fix/remaining-forms-inbox-check (2026-12-09) portal events
//                 store the project id only; a project has one client of record, so the id
//                 still says whose portal it was, and the admin analytics page reads neither.

export const DATABASE = 'bam_portfolio'

/** @type {Record<string, string[]>} */
export const LOG_PII_FIELDS = {
  system_logs: [
    'ipAddress',
    'userAgent',
    'metadata.ipAddress',
    'metadata.userAgent',
    'metadata.email',
    'metadata.userEmail',
    'metadata.userName',
    'metadata.name',
    'metadata.clientEmail',
    'metadata.notes',
    'metadata.note',
    'metadata.url',
    'metadata.passwordLength',
    'metadata.hashPrefix',
    'metadata.properties.email',
    'metadata.properties.userEmail',
    'metadata.properties.clientEmail',
    'metadata.properties.note',
    'metadata.properties.ipAddress',
    'metadata.properties.userAgent',
  ],
  auth_logs: ['email', 'ipAddress', 'userAgent', 'metadata.email'],
  contact_logs: ['email', 'ipAddress', 'userAgent', 'formData.name', 'formData.email'],
  education_logs: [
    'email',
    'ipAddress',
    'userAgent',
    'formData.name',
    'formData.email',
    'formData.schoolName',
    'formData.schoolDistrict',
    'formData.city',
    'formData.state',
    'formData.country',
  ],
  guest_speaker_logs: ['name', 'email', 'ipAddress', 'userAgent', 'metadata.body'],
  workout_feedback_logs: ['email', 'ipAddress', 'userAgent'],
  analytics_events: [
    'properties.ipAddress',
    'properties.userAgent',
    'properties.email',
    'properties.userEmail',
    'properties.clientEmail',
    'properties.note',
  ],
}

/**
 * system_logs rows whose `metadata.error` is a thrown message that could quote personal data:
 * the Inbox-failure lines (the message carried the Inbox's response body until 2026-12-09) and
 * any error text with an `@` in it (a driver error can echo the document, email included).
 */
export const SYSTEM_LOG_ERROR_FILTER = {
  'metadata.error': { $exists: true },
  $or: [
    { message: { $regex: 'Inbox dispatch failed' } },
    { 'metadata.error': { $regex: '@' } },
  ],
}

/** Days a log row is useful: the admin dashboards look back 7, 30 or 90 days. */
export const RECOMMENDED_TTL_DAYS = 90

/** The shortest and longest TTL the redact script accepts, in whole days. */
export const TTL_DAYS_MIN = 7
export const TTL_DAYS_MAX = 3650

/**
 * Read the redact script's TTL flags. The TTL deletes rows, so it runs only with `--ttl`;
 * `--ttl-days=N` alone is refused rather than read as a request for one. N must be a whole
 * number of days from TTL_DAYS_MIN to TTL_DAYS_MAX: a typo such as `--ttl-days=0.5` or
 * `--ttl-days=abc` is refused instead of falling back to a default or expiring nearly every row.
 *
 * Returns { ttl: false } or { ttl: true, days }, or { error } with the reason to print.
 */
export function parseTtlArgs(argv) {
  const ttl = argv.includes('--ttl')
  const daysArgs = argv.filter((arg) => arg.startsWith('--ttl-days='))
  if (daysArgs.length > 1) return { error: 'Give --ttl-days once.' }
  if (daysArgs.length === 1 && !ttl) {
    return { error: '--ttl-days needs --ttl: the TTL deletes old rows, so it only runs when asked for by name.' }
  }
  if (!ttl) return { ttl: false }
  if (daysArgs.length === 0) return { ttl: true, days: RECOMMENDED_TTL_DAYS }
  const raw = daysArgs[0].slice('--ttl-days='.length)
  const days = /^\d+$/.test(raw) ? Number(raw) : NaN
  if (!Number.isInteger(days) || days < TTL_DAYS_MIN || days > TTL_DAYS_MAX) {
    return { error: `--ttl-days must be a whole number of days from ${TTL_DAYS_MIN} to ${TTL_DAYS_MAX}.` }
  }
  return { ttl: true, days }
}

/** Collections a TTL on `timestamp` would apply to. analytics_events is product data, not a log. */
export const TTL_COLLECTIONS = [
  'system_logs',
  'auth_logs',
  'contact_logs',
  'education_logs',
  'guest_speaker_logs',
  'workout_feedback_logs',
]

/** The filter that matches rows holding at least one of `fields`. */
export function anyFieldFilter(fields) {
  return { $or: fields.map((field) => ({ [field]: { $exists: true } })) }
}

/** The $unset document for `fields`. */
export function unsetDoc(fields) {
  return Object.fromEntries(fields.map((field) => [field, '']))
}

/** The TTL index spec for a collection: rows expire `days` after their `timestamp`. */
export function ttlIndex(days = RECOMMENDED_TTL_DAYS) {
  return {
    key: { timestamp: 1 },
    options: { name: 'timestamp_ttl', expireAfterSeconds: days * 24 * 60 * 60 },
  }
}

/** An index's TTL in days, or null when it has none. */
export function ttlDays(index) {
  return typeof index?.expireAfterSeconds === 'number'
    ? Math.round((index.expireAfterSeconds / 86400) * 10) / 10
    : null
}
