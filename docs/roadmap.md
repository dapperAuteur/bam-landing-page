---
app: bam-landing-page
name: Brand Anthony McDonald
stage: live
url: https://brandanthonymcdonald.com
updated: 2026-12-13
---

# Roadmap

BrandAnthonyMcDonald.com is BAM's personal site: portfolio, blog, booking forms, client photo delivery and a private admin. This file is read by the witus.online admin roadmap page (`/admin/roadmap`), so it keeps the shared five-section format. Items come from the README, the git history of `main`, and the open rows of the operator queue (`plans/user-tasks/00-descriptions.md`, gitignored); task numbers below point into that queue. Not to be confused with `projects/bam-portfolio`, the retired legacy site.

## Live now
- Home page with services, about, portfolio and a contact form (reCAPTCHA v3, rate limits)
- Experience, projects and photography pages
- Request forms: `/hire`, `/partner`, `/intake` (start a project) and `/speaking` (invite to a show or event); every public form verifies a reCAPTCHA token on the server
- Form submissions sent to the WitUS Inbox as HMAC-signed webhooks; speaking requests go at high priority
- Blog on an MDX CMS stored in MongoDB, written and published from `/admin/blog`, with `/feed.xml` (RSS) and `/feed.json`
- `/learn`: three course pages (one project course, one foundation course, one quickstart), each marked Live only when its material is public in its repo, never with a ship date
- Photo library at `/admin/photos`, private client galleries with access codes and per-photo approvals, public marketing galleries at `/galleries`
- Client portal at `/portal/[projectId]` with JWT sessions
- Admin: blog, photos, galleries, approvals, projects, contacts, content and logs, grouped into four menus and an account menu (December 2026)
- Sign in with WitUS beside the password login; the password login stays first so an identity-provider outage cannot lock the owner out; sign out of this site only, or of WitUS everywhere
- WitUS Outbox drafts on blog publish, behind the `OUTBOX_TRIGGER_ENABLED` switch
- Health check at `/api/health` that queries MongoDB and is never cached
- Branded 404 and 500 pages, per-page metadata, Article JSON-LD, sitemap and robots
- Vercel Analytics, and PostHog with no autocapture and no session replay, off until a key is set

## In progress
- Blog admin: a draft preview at `/admin/blog/preview/<slug>` (admin-only, never cached or indexed), an author's synopsis and a three-way authorship disclosure on every post (shown at the end of the post, after References, and in both feeds; required to publish), and media size hints in the editor derived from the hero, card and social-card sizes (branch `feat/blog-preview-synopsis-authorship`, task 144)
- Forms and logs: one function shapes every Inbox submission (no blank name, no malformed email), the contact, education and guest-speaker forms move to the same checks as hire and partner, and no log line keeps a request, an email, a name or an IP address (branch `fix/remaining-forms-inbox-check`)
- Cleanup scripts for log rows written before that change: a read-only count and a dry-run redaction, plus a recommended 90-day TTL (branch `fix/old-log-rows-cleanup`, task 133)
- Past-role copy says Developer Relations, the title held (branch `fix/experience-title-devrel`)
- Blog drafts waiting on their publish tasks (tasks 51 to 138): most sit in `/admin/blog` as unpublished drafts, a few are still on `content/` branches; the publishing order lives in the witus blog ledger

## Next
- Run the old-log-row cleanup in production, then decide the TTL on the log collections (task 133)
- A data-retention line in `PRIVACY.md` once the TTL is decided (task 133, step 9)
- Record the `/learn` course videos; the course pages say they are not recorded yet (task 36 for the project course intro)

## Backlog
- Gallery requests listed in `docs/Bugs.md`: videos with the size limits and file types stated, which files a client downloaded or liked, comments and chat per file or per gallery with notices to the admin, email notices when access changes, and invoices, proposals and contracts attached to a gallery
- Confirm the production gallery upload no longer answers 413 (Content Too Large), as `docs/Bugs.md` reported
- SEO, link-preview, mobile-first and ARIA pass across the site (parked idea in `plans/future/`)
- Audit the published posts for AI writing tells (parked idea in `plans/future/`)
- Retire the legacy `bam-portfolio` repo: archive it on GitHub or delete the clones (task 25)

## Blocked on
- Error reporting: Better Stack DSN in Vercel (`SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`); the SDK is wired and inert until then (task 42)
- Truthful uptime alerts: monitors repointed from `/` to `/api/health` (task 43)
- "Send to client" emails from galleries: SMTP settings in Vercel and a smoke test (task 27)
- Replies from the Inbox through Mailgun (task 02)
- Outbox drafts reaching production: a smoke test of a draft on publish (tasks 04 and 07)
- Sign in with WitUS: the final end-to-end smoke test (task 61)
- A correction pasted into the live post `multi-agent-eval-teardown` (task 128)
- `/learn` sign-off for the cover letter and a production mobile Lighthouse run (tasks 38 and 39)
