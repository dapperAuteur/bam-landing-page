<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   My Docs Told People to Wait for Features They Already Had
Slug:    my-docs-told-people-to-wait-for-features-they-had
Excerpt: In my repos, a change is not finished until its docs are. The rule exists because my docs
         kept drifting from the code: a roadmap checkmark for a course that was not built that way,
         a creator guide that told people to wait for tools they already had, and an API spec that
         still describes a response the route never sends. What the rule says, and how little of
         it a machine enforces today.
Tags:    Documentation, AI Agents, Developer Experience, Workflow, WitUS
-->

# My Docs Told People to Wait for Features They Already Had

I build about two dozen apps with Claude writing most of the code. Code is cheap to change now. A helper can ship a feature in an afternoon. The README, the help pages, the roadmap and the API spec around that feature do not change by themselves, and nobody is assigned to notice when they fall behind.

So one of the house rules every repo carries says a change is not done until its docs are.

## What the rule says

The rule lives in my shared rules file, the one block of text every repo's instructions file carries. It went in on July 4, 2026. In short:

- When a change adds, alters or removes something a user can see (a feature, a route, a scope), update the affected docs **in the same branch**. That means the README (feature list, env examples, scripts), the in-app help and tutorials, `docs/roadmap.md` and any public roadmap page, the API and OpenAPI docs, and the style guide when a convention changed.
- Say which docs you touched in the handoff.
- Never leave a checkmark on a roadmap for something that is not true. Downgrade it, with a one-line reason.
- If a doc update really is out of scope, file it as a task in `plans/`. Don't skip it silently.
- Refactors, performance work, schema-only migrations and dev tooling don't count.

None of that is clever. It exists because of what happened when docs were left to "later."

## A checkmark for a course that was not built that way

Learn.WitUS is my course platform. Its roadmap had a bare line: "✅ FAA Part 107." On July 13 a session that was fixing the course wrote down what was actually there. The import had seeded more than 90 lessons as one flat list, so the course had no modules at all. Most of its 14 modules had no quiz. Every "quick check" printed its answer right under the question.

The same commit found the README still saying the FAA seed went to "Trade School," after the course had moved onto Learn.WitUS.

The checkmark was not a lie when someone typed it. Content had been imported. But "imported" and "a course a student can use" are different claims, and the roadmap made the bigger one.

## A guide that told creators to wait

Wanderlust is my app for building 360-degree tours. Its creator guide has a list that opens with "Honest list so you don't wait for features that haven't shipped."

On August 20 that list was checked against the code. Two items on it had already shipped:

- "Bulk media upload: current flow is one file at a time." The uploader took 5 files per batch, 10 for admins, and recognized Insta360's `.insp` and `.insv` files.
- Separate images for a destination's detail page and its card. The guide said each used one image for both. The database already had separate columns, and the edit page had separate pickers.

The README also called the per-course "Save for offline" toggle "still to land." It had landed. The guide said so too, so the two docs disagreed with each other.

The commit message says the guide "was telling creators to wait for things they already have." That is the cost of stale docs in one line. A feature nobody knows about is a feature you built for nothing.

## A spec that still disagrees with its route

FlashLearnAI is my flashcard app, and it has a public API with an OpenAPI spec. In August I wrapped that API in an MCP server, so an AI assistant can call it. The wrapper was typed from the spec, and it found two places where the spec and the route code disagree:

1. The spec says the usage endpoint's whole response body is the usage object. The route wraps it in the same `{ data, meta }` envelope every other endpoint uses.
2. The spec says `POST /api/v1/generate` returns 201. When a public deck for the topic already exists, the route reuses it and returns 200.

The wrapper's README notes both, and the wrapper follows the code, not the spec. Today I checked the spec on FlashLearnAI's `main`. Both disagreements are still there, four months later.

This one teaches the rule's limit. The rule fires at the moment of change. It says nothing about drift that was already in the repo, and a note in a different repo is not a fix.

## How it is enforced, honestly

The rule's text claims a guard: a Stop hook, a script Claude Code runs when a session tries to finish. Mine is `scripts/hooks/docs-sync-check.mjs`, written the same day as the rule. It compares the branch to `main`. If app code changed (files under `app/`, `src/`, `lib/`, `components/` and similar) and no doc did (a README, a roadmap, anything in `docs/` or `help/`, an OpenAPI file), it stops the session once and lists the files. The session then either updates the docs in the branch or files a deferral. It blocks only once, and it lets the session go on any error, because a docs reminder should never trap a session.

Three days later it needed a fix. My `plans/` folders are ignored by git, so the approved way out, "file a task in `plans/`," never showed up in the diff. The hook kept blocking sessions that had done the right thing. Now a `plans/` file written in the last six hours counts.

Here is the part I had not looked at until I wrote this post. Hook settings live in `.claude/settings.json`. In the hub, and in most of my repos, git ignores that folder, so the hook stayed on the machine where it was written. Nobody ever installed it anywhere else. I checked all 27 repos today:

- In the hub repo, the hook is wired and blocks.
- Learn.WitUS has its own version that prints a reminder and does not block.
- The other 25 have the rule text and no hook at all.

The task to install it for every repo has been open since July. Its last triage note, on November 10, lists the hook's install scope as still open.

So for most of my repos, the "gate" is a paragraph the agent reads. Agents follow written rules most of the time. Most of the time is how a checkmark survives for weeks.

One part does work without anyone remembering. The roadmap page in my admin reads `docs/roadmap.md` from every repo's `main`, and flags a roadmap as possibly stale when `main` has commits more than 14 days newer than the file. That doesn't prove a roadmap is true. It does show which ones nobody has looked at.

## What I'd tell someone running many repos with agents

- **Put the doc update in the same branch as the code.** A separate "docs pass" later is a pass that doesn't happen.
- **Treat a checkmark as a claim.** Write what shipped, not the name of the feature.
- **Audit from the consumer's side.** A typed client, a new user, or a wrapper reads your docs literally. My spec drift was found by code that refused to guess.
- **Check where your guard actually runs.** My rule said a hook enforced it. In 25 of 27 repos, nothing did. If your enforcement lives in a settings file nobody copies, it lives on one machine.
- **Count old drift separately.** A same-branch rule stops new drift. Old drift needs its own task, with a date.
