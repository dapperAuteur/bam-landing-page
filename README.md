# BAM: Brand Anthony McDonald

Personal brand platform and portfolio for Brand Anthony McDonald: developer relations, voiceover artist, business consultant, and content creator. Lives at **[brandanthonymcdonald.com](https://brandanthonymcdonald.com)** and is part of the WitUS ecosystem.

## About

A full-stack Next.js App Router application that combines a public portfolio + blog with a private admin dashboard, a client portal, and a photo-delivery system.

**What it does:**
- Showcases professional services: developer advocacy, voiceover, technical education, brand consulting, and content creation
- Hosts 70+ blog articles on a unified **MDX CMS** (rich, interactive posts authored from the admin and rendered from MongoDB), with RSS + JSON feeds
- Provides a client portal for project-based access with per-project custom URLs
- Runs a **photo system**: a central library, private **client galleries with per-photo approvals**, and public **marketing galleries**
- Routes client + publishing activity through the **WitUS Inbox** (submissions/comments/approvals) and **WitUS Outbox** (coming-soon social drafts on publish)
- Features an admin dashboard for managing content, photos, galleries, projects, contacts, and analytics

## Features

- **Landing page**: Hero, services, about, portfolio, contact form with reCAPTCHA v3 and rate limiting
- **Blog (MDX CMS)**: 70+ posts in a unified `blog_posts` collection; authored in the admin MDX editor; rendered via `@mdx-js/mdx` with a closed component registry (`<Chart>`, `<Carousel>`, `<CodeBlock>`, `<YouTubeEmbed>`, …); ISR-cached. See [docs/MANAGE_BLOG.md](./docs/MANAGE_BLOG.md).
- **Feeds**: `/feed.xml` (RSS 2.0) and `/feed.json` (JSON Feed), auto-updating from the same data layer
- **Photo library**: upload once at `/admin/photos`, reuse across galleries, blog, and portfolio (Cloudinary-backed). Each card shows where its photo is used (posts and galleries; **Recount usage** rebuilds the counts). Deleting a photo is refused while any post or gallery still shows it, and removing a library photo from one gallery keeps its file for everywhere else
- **Galleries**: private **client** galleries (access code, downloads, like/comment, **per-photo approve/reject**) and public **marketing** galleries at `/galleries`; admin can **send the gallery link to the client by email** and review approvals at `/admin/approvals`
- **Client portal**: project-based access at `/portal/[projectId]` with JWT-authenticated sessions
- **Admin dashboard**: manage blog posts, photos, galleries, projects, contacts, education submissions, and workout feedback
- **Ecosystem integration**: signed-webhook dispatch to the WitUS Inbox (client/contact activity) and Outbox (social drafts)
- **SEO + a11y**: per-page metadata, Article JSON-LD, robots, sitemap, skip-link, single-`<main>` landmarks
- **Graceful errors**: branded 404 (`not-found`) and 500 (`error` / `global-error`) pages that route users back into the app
- **Analytics**: Vercel Analytics + per-project engagement tracking
- **Error monitoring**: server, edge, and browser crashes report to Better Stack through the Sentry SDK, with a scrubber (`lib/sentry-scrub.ts`) that strips credentials and visitor PII before anything leaves the process. Inert until a DSN is set. See [Error monitoring](#error-monitoring).
- **Health check**: `/api/health` pings MongoDB on every request and is never cached, so an uptime monitor can tell a live app apart from a cached homepage. See [Health check](#health-check).

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Styling | TailwindCSS, Framer Motion |
| Database | MongoDB Atlas (official `mongodb` driver) |
| Blog rendering | `@mdx-js/mdx` (`evaluate` + `react/jsx-runtime`) |
| Auth | NextAuth v4 + JWT |
| Storage / media | Cloudinary |
| Email | Nodemailer over SMTP (Mailgun in production) |
| AI | Google Gemini API (proxy route only; no page calls it, see `plans/2026-08-01-ai-proxy-disposition.md`) |
| Ecosystem | WitUS Inbox + Outbox (HMAC-signed webhooks) |
| Analytics | Vercel Analytics |
| Error monitoring | Better Stack, via the Sentry SDK (`@sentry/nextjs`) |
| Tests | Vitest |
| UI | Radix UI, Lucide React |

## Getting Started

### Prerequisites

- Node.js 18+
- MongoDB Atlas cluster
- Cloudinary account
- Google reCAPTCHA v3 keys
- An SMTP provider (Mailgun in production) for outbound email

### Install & Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Tests:

```bash
npm test        # one pass
npm run test:watch
```

### Environment Variables

Copy **[`.env.example`](./.env.example)** to `.env.local` and fill it in; that file is the canonical, commented list. The groups are:

- **Database**: `MONGODB_URI` (plus legacy aliases `MONGODB_CONNECTION_STRING` / `MONGO_URI` / `DATABASE_URL`, kept in sync)
- **Auth**: `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `JWT_SECRET`
- **Admin**: `ADMIN_EMAIL`, `ADMIN_API_KEY`
- **reCAPTCHA v3**: `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY`. Required: every public form (contact, hire, partner, intake, speaking, education, guest speaker, workout feedback) verifies a token server-side and rejects submissions without one.
- **Email (SMTP / Mailgun)**: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`
- **Cloudinary**: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- **WitUS Inbox**: `INBOX_INGEST_URL`, `INBOX_INGEST_SECRET`, `INBOX_SOURCE_SLUG`
- **WitUS Outbox**: `OUTBOX_INGEST_URL`, `OUTBOX_INGEST_SECRET`, `OUTBOX_SOURCE_SLUG`, `OUTBOX_TRIGGER_ENABLED`, `PRODUCT_OWNER_USER_ID`
- **Error monitoring (optional)**: `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, and optionally `SENTRY_ENVIRONMENT` / `NEXT_PUBLIC_SENTRY_ENVIRONMENT` / `SENTRY_ORG` / `SENTRY_PROJECT` / `SENTRY_AUTH_TOKEN`
- **Ecosystem SSO (optional)**: `WITUS_OIDC_CLIENT_ID`, `WITUS_OIDC_CLIENT_SECRET`, and optionally `WITUS_OIDC_DISCOVERY_URL`. See [Sign in with WitUS](#sign-in-with-witus).

## Sign in with WitUS

`/login` offers **two** ways into the admin: the email + password form, and — when
`WITUS_OIDC_CLIENT_ID` is set — "Sign in with WitUS", the ecosystem IdP at
`accounts.witus.online` as a NextAuth v4 OIDC provider (registered there as slug `bam`,
client_id `witus-bam`, callback `/api/auth/callback/witus`).

**SSO sits alongside the password login; it does not replace it.** The credentials provider
is unchanged and stays the primary, first-rendered path. An IdP outage, a rotated secret, or a
revoked OIDC client must never be able to lock the site owner out of his own admin, so the
password form works with nothing but `NEXTAUTH_SECRET` and MongoDB reachable. Unset
`WITUS_OIDC_CLIENT_ID` and the whole feature goes dark, cleanly.

**Signing in with a WitUS account does not grant admin.** Both providers resolve the role the
same way: the email must have a `bam_portfolio.users` document with `role: "admin"`, and
[`lib/auth/authorize.ts`](./lib/auth/authorize.ts) gates `/admin/*` and `/api/admin/*` on
`token.role === "admin"`. A WitUS sign-in for an address with no such record is refused
outright, and the JWT callback re-reads the role from this database rather than trusting any
claim from the IdP. The IdP proves *who* you are; this database decides *whether* you are an
admin here.

Two behaviours come with it:

- **"Continue as &lt;name&gt;"** — the login page renders immediately as always, and in parallel
  asks the IdP over CORS whether this browser already has a WitUS session. If it answers, the
  button's label changes. A failed, blocked, or timed-out probe is completely invisible: no
  error, no spinner, no layout shift. Safari ITP and Firefox Total Cookie Protection block the
  third-party cookie and correctly answer nothing. The name is display copy and never a
  credential — clicking runs the real OIDC code flow.
- **Sign out, or sign out of WitUS everywhere** (BAM, 2026-10-29, witus task 128 option (b)) —
  **Sign out** ends only this site's session; the WitUS session and every other WitUS app stay
  signed in. A second, secondary control, **Sign out of WitUS everywhere** (nav Admin menu,
  mobile menu, admin bar), also ends the shared WitUS session; its help text says other WitUS
  apps stay signed in until you sign out of them. It destroys the local session **first**, then
  hands off to the IdP's endsession endpoint. The order is the safety property: if the IdP is
  unreachable, you are still signed out here.

Implementation: [`lib/auth/witus-sso.ts`](./lib/auth/witus-sso.ts) (pure helpers, unit-tested),
[`lib/auth/witus-config.ts`](./lib/auth/witus-config.ts) (server-resolved URLs),
[`lib/auth/authOptions.ts`](./lib/auth/authOptions.ts) (provider + the admin check), and
`components/auth/`.

## Error monitoring

Crash reporting goes to **Better Stack**, which ingests over the Sentry protocol, so the client is the
standard `@sentry/nextjs` SDK. Wiring:

| File | Runtime |
|---|---|
| `instrumentation.ts` | loads the server/edge config, plus `onRequestError` for App Router request failures |
| `sentry.server.config.ts` | Node runtime (route handlers, RSC) |
| `sentry.edge.config.ts` | edge runtime (`middleware.ts`, the admin guard) |
| `instrumentation-client.ts` | browser, plus `onRouterTransitionStart` |
| `app/global-error.tsx` | root-layout crashes, via `Sentry.captureException` |
| `lib/sentry-scrub.ts` | the `beforeSend` scrub applied to all four runtimes |

**It is inert until a DSN is set.** Every init is guarded on `SENTRY_DSN` (server/edge) or
`NEXT_PUBLIC_SENTRY_DSN` (browser); with neither set the SDK never initializes and the site behaves
exactly as it did before. Tracing and session replay are pinned to `0`: errors only, no performance
spend, and no recording of a visitor's session on a site that has client galleries and a client portal.

**What is scrubbed.** A crash report is a copy of whatever the process was holding when it broke, so
`lib/sentry-scrub.ts` removes it before send: inline URI credentials (the Mongo connection string
carries its password in the URL), secret query params in both `request.url` and the separate
`request.query_string`, cookie and `Authorization` headers, forwarded-IP headers, JWTs, `Bearer`
credentials, env-var-shaped labelled secrets (`NEXTAUTH_SECRET=...`), email addresses, and any
secret-named key found anywhere in `extra`, `tags`, `contexts`, `breadcrumbs`, or a form body. It is
deliberately key-aware and matches whole name segments, so `authorName`, `keyboard`, `design`,
`state`, and `error.code` all survive: an unreadable report is not a safe report, it is just useless.
`contexts.trace` is exempt because Sentry needs it to stitch an event together.

`npm test` covers both directions (secret removed, context kept). If you change the scrubber, run it.

Source maps upload only when `SENTRY_ORG`, `SENTRY_PROJECT`, and `SENTRY_AUTH_TOKEN` are all set;
without them the build skips the upload and you get minified stack traces, not a failed build.

## Health check

**Point uptime monitors at `/api/health`, not at `/`.** The homepage can answer `200` straight out of
the CDN cache while MongoDB is unreachable, so a monitor on `/` can stay green through an outage that
breaks every page that reads data. `/api/health` cannot: it runs a real `ping` against MongoDB on
every request and sets `Cache-Control: no-store` (plus `force-dynamic` and `revalidate = 0`).

| | |
|---|---|
| Route | `GET /api/health` (also answers `HEAD` with the same status and no body) |
| Auth | None. Public, so a monitor needs no credentials. |
| Healthy | `200` · `{"ok":true,"checks":{"db":"ok"}}` |
| Unhealthy | `503` · `{"ok":false,"error":"database_unreachable"}` |
| Timeout | 4s. A database that has not answered by then counts as unreachable and returns `503`. |

**What it checks: the database, and nothing else.** No Cloudinary, Gemini, SMTP, or WitUS
Inbox/Outbox call happens here. Those are real dependencies, but a vendor outage must not turn the
uptime monitor red while the site is still serving every page it owns.

**What it tells an attacker: one bit.** The response carries no version, no env values, no counts,
and no portal or client-gallery data. The failure body is a fixed literal and the handler's `catch`
has no binding at all, because a Mongo error quotes the connection string and that string carries its
password inline. For the same reason the failure log line is a bare constant with no error object
interpolated: passing the error to `console.error` would only move the leak to the log sink. The
tradeoff is real and deliberate: when this returns `503` you learn *that* the database is unreachable,
never *why*, so diagnose the cause from Better Stack crash reports or the Mongo Atlas console.

`npm test` covers both directions, including that a credential-bearing failure reaches neither the
response nor the logs. If you change the handler, run it.

The NextAuth middleware does not touch this route: its matcher is `/admin/:path*` and
`/api/admin/:path*` only.

## Key Routes

| Route | Description |
|---|---|
| `/` | Homepage |
| `/experience` | Work experience timeline |
| `/projects` | WitUS ecosystem projects |
| `/blog` · `/blog/[...slug]` | Blog listing · post (MDX/CMS) |
| `/learn` · `/learn/<course>` | Three agent-engineering courses. Status and links live in `COURSES` in `app/learn/page.tsx`: Live (linked to the public course) or In progress, never a ship date |
| `/feed.xml` · `/feed.json` | RSS · JSON feeds |
| `/photography` | Public photography showcase |
| `/galleries` | Public marketing galleries |
| `/client-gallery/[galleryId]` | Client gallery viewer. With **Require Password** on, `/api/client-gallery/[galleryId]` returns only the event and client name (no photos, description or settings), and the viewer unlocks at `/api/client-gallery/[galleryId]/authenticate` (a non-empty code that matches the stored one; a gallery with no stored code never unlocks), keeps the code in memory only, and sends it as the `x-gallery-access-code` header (URI-encoded) on every photo action (approve, reject, comment, favorite, like) and every download. Each of those routes checks it first through `lib/client-gallery/access.ts` (constant-time compare): 401 without the right code, 410 once the gallery has expired, and nothing is written, sent to the Inbox or downloaded before the check passes. A 401 sends the viewer back to the code form. A signed-in admin (the next-auth session with role `admin`, checked on the server, never a client flag) needs no code: the GET returns a protected gallery whole, marked `adminView` and sent `Cache-Control: private, no-store`, and the routes above let the admin through when no code is sent (a sent code is checked as for anyone). With **Require Password** off, the gallery is public and needs no code. Every wrong code, at `/authenticate` or on any later call, counts toward the guess limit; too many answer 429 (see [Client access codes](#client-access-codes)). Comments are trimmed and capped at 2,000 characters; an unknown action answers 400 |
| `/portal/[projectId]` | Client project portal. With **Require Password** on, the page unlocks at `/api/client-portal/[projectId]/authenticate` (a non-empty code that matches the stored one, compared in constant time; a project with no stored code never unlocks; an expired one answers 410), which starts a 72-hour session in an httpOnly cookie scoped to `/api/client-portal`. The project route, `respond` (approve, decline, request a revision, which emails BAM) and `analytics` each check that session through `lib/client-portal/access.ts` before they write, email or record anything: 401 without it, and the project route then returns only the project and client name for the code form. A forged or stale session token counts toward the guess limit. A session is tied to the code it was opened with, so any change to the stored code ends it (saving a new code in the admin Settings tab also deletes the project's session rows). A session row holds no token, email or IP address. With **Require Password** off, the portal is public and needs no session |
| `/intake` · `/hire` · `/partner` | Client intake forms. They forward to the WitUS Inbox at priority `normal`. Email is checked with the Inbox's own pattern (`lib/forms/inboxFields.ts`, shared with `/speaking`); all three validate, rate limit and send the same cleaned values, and their logs carry no personal data (no email, name or message, and no IP address or user agent). The contact, education and guest-speaker forms (`/api/contact`, `/api/education`, `/api/guest-speaker`) follow the same rules; their rate limits count their own submissions collections, never a log. Every Inbox submission passes through `lib/inbox/inboxContract.ts`, which leaves out a blank `submitter_name` or an email the Inbox would refuse, and an Inbox failure is logged as form type plus HTTP status |
| `/speaking` | Invite BAM to a show or event (podcast, stream, YouTube, conference, meetup, school, museum). Posts to `/api/forms/speaking`, which forwards to the WitUS Inbox as form type `speaking-invite` at priority `high`, so the Inbox sends its SMS alert (hire and partner stay `normal`). The page promises a reply within two business days and names the venues for unpaid appearances (`lib/forms/speakingRequest.ts`) |
| `/admin/*` | Admin dashboard (protected): `blog/posts`, `photos`, `galleries`, `approvals`, `projects`, `contact`, `logs` |
| `/login` | Login page: email + password, plus "Sign in with WitUS" when ecosystem SSO is configured |
| `/api/health` | Uptime probe: pings MongoDB, never cached. See [Health check](#health-check). |

## Client access codes

Client galleries and portal projects share one access-code check (`lib/access/access-code.ts`) and one guess limit (`lib/access/guess-limit.ts`).

- **New codes need 8 characters.** The admin create and update routes for galleries and projects (the gallery photos `PUT` included) refuse a new or changed code under 8 characters, an empty code while **Require Password** is on, and any field name with a dot or a leading `$` (which `$set` would apply below the checked fields). A code saved before this rule keeps working at any length as long as it is not changed. The admin forms have a **Generate code** button (10 characters with no `i`, `l`, `o`, `0` or `1`).
- **Lost codes.** `/admin/galleries` shows each protected gallery's code behind a **Show code** button, with **Copy**, so it can be given to a client who lost it. It comes from the admin-only `/api/admin/galleries` route; no public route returns a code.
- **Guess limit.** Every failed code check (a wrong code at `/authenticate`, a wrong `x-gallery-access-code` on a gallery call, a forged or stale portal session token) is stored in the `access_attempts` collection. A missing code is not counted. Before comparing a code, the check answers 429 when either limit is reached: 10 failures from one IP on one gallery or project in 15 minutes, or 50 failures on one gallery or project from all IPs in an hour. While limited, even the right code waits, and a success never clears anyone's count. Each code check writes its attempt before it reads the counts, so a burst of parallel guesses cannot all slip under the limit: no more than 10 are compared. One IP means one IPv4 address or one IPv6 /64 (an IPv6 client usually holds a whole /64). The client pages show the 429 message ("Too many tries. Wait 15 minutes, then try again.").
- **No raw IPs.** A row is `{ kind, resourceId, ipHash, at }`. `ipHash` is an HMAC-SHA256 of the client IP keyed from `JWT_SECRET` (or `NEXTAUTH_SECRET`), so a copy of the table cannot be reversed by hashing every IPv4 address. Portal sessions (`client_sessions`) store the same hash instead of the IP. There is no fallback key: with neither secret set, protected galleries and portals answer 500 until one is set (public ones keep working).
- **Indexes.** The counts filter by time window, so they are right without any index. To keep them fast and let old rows expire an hour after they are written, run once per database:

  ```bash
  node scripts/ensure-access-attempt-indexes.mjs           # dry run: lists what it would create
  node scripts/ensure-access-attempt-indexes.mjs --apply   # creates the missing indexes
  ```

  It is safe to run twice, and it reports (never changes) an index that exists with other options.

## Docs

See the [`/docs`](./docs/) directory for site-management guides:

- [MANAGE_BLOG.md](./docs/MANAGE_BLOG.md): Authoring posts in the MDX CMS admin
- [MANAGE_SITE.md](./docs/MANAGE_SITE.md): Adding experiences, projects, and skills
- [MANAGE_SHARE.md](./docs/MANAGE_SHARE.md): Social sharing features

## Privacy

See [PRIVACY.md](./PRIVACY.md) for the privacy policy covering data collection and handling on this platform.
