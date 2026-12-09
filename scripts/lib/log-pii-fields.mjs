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
//                 ipAddress, userAgent) into metadata too.
//   auth_logs     lib/logging/authLogger.ts: email, ipAddress, userAgent on every row.
//   contact_logs  lib/logging/contact-logger.ts: email, ipAddress, userAgent, formData.name,
//                 formData.email.
//   education_logs lib/logging/education-logger.ts: the same plus the school, district, city,
//                 state and country in formData.
//   guest_speaker_logs app/api/guest-speaker/route.ts: name, email, ipAddress, userAgent.
//   workout_feedback_logs app/api/workout-feedback/route.ts: email, ipAddress (userAgent in
//                 the type, never written, listed for safety).
//   analytics_events lib/logging/logger.ts AnalyticsLogger: properties.ipAddress and
//                 properties.userAgent when a caller passed `request` (portal views), and
//                 properties.userEmail from the user_* helpers. The portal's clientEmail stays:
//                 it is the client of record on that project, shown in the admin analytics.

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
  guest_speaker_logs: ['name', 'email', 'ipAddress', 'userAgent'],
  workout_feedback_logs: ['email', 'ipAddress', 'userAgent'],
  analytics_events: ['properties.ipAddress', 'properties.userAgent', 'properties.userEmail'],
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
