<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   My Coding Standard Said Jest. None of the Four Apps Had It Installed.
Slug:    my-coding-standard-said-jest
Excerpt: Every repo in my ecosystem points its AI agents at one coding standard: one default stack,
         two apps grandfathered on an older one, and twelve settled arguments. Three months after
         I wrote it, a check of the actual package files found that the testing tool it named for
         four apps was installed in none of them. A standard that describes your repos is a set of
         claims about them, and it needs checking like any other claim.
Tags:    AI Agents, Developer Experience, Standards, Testing, WitUS
PUBLISH ONLY AFTER: ledger #61 (`the-branch-i-did-not-merge`) is live, since this post links to it.
-->

# My Coding Standard Said Jest. None of the Four Apps Had It Installed.

The shared rules every one of my repos carries end with a short section called "Coding conventions." It doesn't hold the conventions. It points to one file in the hub repo, `docs/shared-ui-ux-dx.md`, and tells the agent to read it before writing UI or API code.

That file is not copied into the repos the way the rules are. Every repo reads the one copy. The file says so at the top, and adds: "When a repo's local `STYLE_GUIDE.md` disagrees with this file, **this file wins**."

So it had better be right.

## What the standard says

I wrote it on July 4, 2026, by gathering the style guides, contributing guides and agent instructions from every repo and settling where they disagreed. There were twelve disagreements. A few of the winners:

- Named exports only, except for Next.js pages and layouts.
- Neutral colors use `slate`, never `gray`, because `text-gray` was the most common contrast bug.
- No em or en dashes in user-facing copy or docs.
- Every API and server action returns one shape: `{ ok: true, data }` or `{ ok: false, error, code }`.
- Commit messages are written after the work and describe the actual diff.

Then the part this post is about, the stack. The default is **Neon Postgres, Drizzle ORM, pnpm, Vitest for unit tests, and Playwright with an axe accessibility check**. New repos follow it.

Two apps are grandfathered: CentenarianOS and Work.WitUS. They run on Supabase, with row-level security and Supabase's own sign-in, and the standard says to leave their stack alone until I decide otherwise. In July it described them as "Supabase + Postgres/RLS + npm + Jest," and their testing section said Jest with React Testing Library and 80 percent coverage on business logic.

The same file flagged two more apps, Tour Manager and Fly.WitUS, as "also currently on Supabase+Jest," and a task asked me to decide whether to grandfather them or move them.

## October 5: the package files

On October 5 a session checked those claims against each app's `package.json` on `origin/main`. The commit and its diff have the results:

- CentenarianOS runs unit tests with Node's built-in `node --test`, plus a Playwright accessibility suite.
- Work.WitUS runs `node --test` suites only.
- Tour Manager is on Supabase with Vitest.
- Fly.WitUS was already on Neon and Drizzle, with no unit test runner at all.

Jest was installed in none of the four, and it never had been: `git log` finds no commit that ever added Jest to any of their package files. The label came from the survey that produced the standard, which had sorted the repos into two families and named the second one "Supabase+RLS+npm+Jest." The family name was wrong for every member.

The fix corrected the facts and kept the testing rule, with a dated note under it: "Reality check 2026-10-05: neither repo has Jest installed today." Whether those two apps should adopt Jest or move to Vitest is my decision, and it is still open.

## The same file, two more times

That was not the only line in the file that the repos had outgrown.

**"Do not migrate yet."** The grandfather clause says to keep the two apps on their stack "until BAM decides otherwise." On October 30 I decided otherwise for Work.WitUS: it is moving to its own Neon database with Drizzle. Its own roadmap says the Drizzle schema, migrations and migrate workflow are built, and the data access moves next. The standard still lists it under "do NOT migrate yet."

**"Additive only."** The grandfathered database rules say migrations are additive: add columns, never drop or rename shared tables or columns. While consolidating old branches in CentenarianOS, I found one that would have replaced a `CHECK` constraint with a shorter list of allowed values, dropping a subscription tier a later migration had added. No column was dropped. Nothing in it broke the rule's words, and every row on that tier would have failed the new check. I wrote that up in [The Branch I Did Not Merge](/blog/the-branch-i-did-not-merge). The rule in the standard still reads the same.

## What I found today

Before writing this I checked all 27 repos' `main` branches for lockfiles and test tools:

- **Jest is installed in exactly one repo: FlashLearnAI.** FlashLearnAI is not on the grandfathered list. It runs on MongoDB, and so does BrandAnthonyMcDonald.com. The standard's stack section mentions neither. My preview-cleanup rule does list both as MongoDB apps, so I knew. The standard just never said.
- **pnpm is the lockfile in 12 of the 25 JavaScript repos.** The other 13 use npm, including the hub repo that publishes the standard.
- **Vitest is in 20 of them.**

And the line that bothers me most is in the shared rules block itself, the text all 26 repos carry. It still says "Two repos are grandfathered on Supabase+Jest and documented there as exceptions." The standard it points to has said since October 5 that neither has Jest. So every agent that opens any of my repos reads a claim the next file over contradicts.

None of this broke a build. But a standard exists to answer questions before an agent guesses. An agent that reads "Jest" goes looking for a Jest config that isn't there. An agent that reads "do not migrate" in the middle of a migration has two instructions and has to pick one.

## Why it drifted

The standard describes repos, and the repos kept moving. Each correction went into the file it was found in, on the day it was found. Nothing went back to check the rest of the file, or the one-line summary in the rules block that points to it.

I already have a rule that covers this: read a value from the system that owns it, and don't present a guess as fact. A stack listed in a standard is a value owned by `package.json`. I wrote it from a survey's grouping and never read the files.

## What I'd do differently, and what I'd tell you

- **Generate the facts, write the policy.** "Default stack is Vitest" is policy. "Repo X uses Vitest" is a fact, and a script can read it from the lockfile and `package.json` every time. My survey today took one short script.
- **Date every fact in a standard.** "Checked against `package.json` on `origin/main`, 2026-10-05" told me exactly how old the correction was. The undated lines are the ones I couldn't trust.
- **Keep the exception list complete.** An app that is off the default stack and not on the exception list is a question nobody answered.
- **Check the pointer, not just the page.** My one-line summary in the rules block outlived the correction in the file it points to by two months.
- **When a decision changes, find every sentence that depended on the old one.** "Until BAM decides otherwise" is a sentence that goes stale the day I decide.
