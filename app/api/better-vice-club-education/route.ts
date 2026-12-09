// app/api/better-vice-club-education/route.ts
//
// A second address for the education handler. Until 2026-12-09 this file was a stale copy of
// app/api/education/route.ts (made 2025-09-07) that no page posts to: the Better Vice Club
// pages post to /api/education. The copy kept the loose email check, logged the visitor's
// email, IP address and user agent, and never mirrored to the WitUS Inbox. It now serves the
// same handler, so the two addresses cannot drift apart again.
export { POST, GET, PUT, DELETE } from '../education/route'
