<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   What a New App Gets on Day One, and the Two Steps It Missed
Slug:    what-a-new-app-gets-on-day-one
Excerpt: When a product joins my app ecosystem, a numbered list runs from a scored verdict to a
         roadmap file. The list started with six steps in April and grew as mistakes cost me.
         Here is what it holds, how my newest app went through it, which steps got skipped,
         and why the ones a script checks are the ones that get done.
Tags:    AI Agents, Developer Experience, Onboarding, Workflow, WitUS
PUBLISH ONLY AFTER: my-contractor-app-lived-at-my-health-apps-address, three-folders-called-bam-portfolio
         and a-roadmap-file-in-every-repo are live (this post links all three).
-->

# What a New App Gets on Day One, and the Two Steps It Missed

My apps are built by AI agents working in about 26 repos. An agent starting in a repo knows what the repo tells it and nothing else. So when a new product joins, the first job is not code. It is making the repo say what it is and how work is done there.

That job is a numbered list in the CLAUDE.md of my witus repo, under "Ecosystem onboarding rule." It ends with a sentence that explains the whole thing:

> The principle: identity confusion is a *first-day* problem. Catching it on day one in CLAUDE.md is cheap; catching it after multiple sessions of misnamed work is expensive and BAM has paid that cost more than once.

## How the list grew

The list was born on April 28, 2026, with six steps. Most were about identity and record-keeping: put the repo identity note in the new repo's CLAUDE.md, add the operator-task rule, and record the new product in my own lists so the next session can find it. The identity note came from a website I had in four folders, and I wrote about it in [Three Folders Called bam-portfolio](/blog/three-folders-called-bam-portfolio).

Most of what came after traces to a specific cost:

- **By May 30:** ten steps. The branch rule had joined, and that day added the plans convention, a citation pointer, and a git hook that refuses commits on `main`.
- **July 4:** the rules stopped being pasted by hand. One file in the witus repo holds them, and a script writes them into every listed repo as a managed block.
- **September 18:** a step 0, after one day of research on a sports app idea turned up the facts that sank it. A product needs a written analysis, scored with my vetting rubric, with a Build verdict or my override written into the analysis.
- **October 28:** step 11, after one app needed a production connection string pasted into a terminal four times in one evening. Anything that must run after a deploy, like database migrations, runs from a workflow on merge, with a manual fallback in a tracked runbook.
- **October 29:** step 12, after a status question about eight apps took an evening to answer. Every app keeps a `docs/roadmap.md` in one format, which an admin page reads. That one has [its own post](/blog/a-roadmap-file-in-every-repo).

## The list today

Grouped, steps 0 to 12 read like this.

**Before any code.** A scored analysis and a verdict.

**What the agent reads.** The new repo's CLAUDE.md opens with one line saying which product it is. Below that sits the managed block of shared rules: the identity note, the operator-task rule, the branch rule, the plans convention, the citation rule and the rest. Onboarding a repo to the block means adding it to `docs/ecosystem-repos.json` and running the propagate script.

**What git enforces.** A `.githooks/pre-commit` file that refuses commits on `main` or `master`. Each clone turns it on once with `git config core.hooksPath .githooks`.

**What the ecosystem records.** If the new name could be confused with anything, the witus CLAUDE.md gets a line naming the near misses. The product goes into a product index in my plans folder, into the registry section of my commercial playbook, and into Claude's memory notes.

**What runs after deploy.** A migrate workflow on merge to `main`, plus a runbook section with the same commands for my laptop.

**What shows status.** A `docs/roadmap.md`, a row in the roadmap registry, and the repo added to the read-only token the roadmap page uses.

## One app through the list

The newest product is Fit T. Cent Assessments, a portfolio app that assesses movement from a phone camera. It went through the list over three days.

**October 31, step 0.** The analysis scored the paid version 2.35 on a scale of 1 to 5, a Park verdict. The portfolio version scored 2.70, also Park. I chose to build the portfolio app anyway. The analysis now has a section headed "BAM override, 2026-10-31: build a portfolio app." The rubric allows an override. It does not allow an unwritten one.

**November 1, in the app's repo.** One commit added the CLAUDE.md identity and stack section and the pre-commit guard. Another added the operations runbook and updated the roadmap, first written October 29.

**November 1, in the witus repo.** One commit added the repo to the shared-rules list, moved its roadmap entry so the page reads the app's own file, registered its sign-in client, and added its line to the identity note. That line names six things the app must not be confused with, including two stale copies of its own repo sitting beside it on disk.

**November 2.** The migrate workflow, a cleanup workflow for preview databases, and runbook updates.

The product index in my plans folder was last changed on October 27 and has no row for the app. The commercial playbook is still the October 27 edition, and it does not mention the app either. Steps 8 and 9 never happened.

## The pattern in what got skipped

The shared-rules list, the roadmap registry and the sign-in client are all read by `check-registries.mjs`, which fails CI when they disagree. The pre-commit hook, the runbook and the workflows are files in the app's own repo, written in the same sessions as the code.

The same script also reads the product directory, where the app still has no entry. It has warned about that since November 1, and a warning does not fail CI. The checks that fail got done. The one that only warns did not.

Steps 8 and 9 are edits to markdown files in a gitignored folder. No script reads them. Nothing fails when they are stale. They depend on someone remembering, at the end of a long session, to open two more files.

The same pattern shows across older repos. A survey on November 3 counted the pre-commit guard in 25 repos and missing in 2: two course landing pages. On December 7 both still lack it on `main`. The same survey found the roadmap file missing in 15 repos and the migrate workflow missing in 16 repos that have a database. A step added in October reaches an older repo only when someone files a task for it. Ordinary work in the repo does not bring it along.

## The cost of a late fix

Work.WitUS is the app I built for gig work. It began on March 10, 2026, as a copy of my health app, CentenarianOS. Its second commit is titled "start stripping CentOS."

On November 4, a check found that its production setting for its own address, `NEXT_PUBLIC_SITE_URL`, still said `https://www.centenarianos.com`. That one value decided the sign-in redirect, the links in emails, the sitemap, the robots file and the payment return links. Because the address did not match the page, the "Sign in with WitUS" button hid itself. The full story is in [My Contractor App Thought It Lived at My Health App's Address](/blog/my-contractor-app-lived-at-my-health-apps-address).

It is the same kind of mistake the onboarding list exists to stop: the app inherited another app's identity. But my list covers what agents read and what the registries say. It does not cover an inherited setting in a hosting dashboard. The mistake sat until a check in November found it, because nothing on any list looked there.

Fixing it took a helper in the code, a warning in the server log, a dashboard change and a redeploy. On day one, the setting alone would have been one value in a settings screen.

## What I would tell someone running many projects with AI agents

- **Write the day-one list down, and number it.** A numbered list can be checked against a repo. "Set it up like the others" cannot.
- **Add a step when a mistake costs you.** My list went from six steps to thirteen in about six months.
- **Turn steps into checks where you can.** The steps a failing check reads got done. A warning and a prose file got skipped.
- **When an app is split from another, read every setting it inherited.** Copied code is visible in the repo. Copied configuration is not.
- **Count the old repos too.** A new step protects new apps. The ones that joined before it need their own task.
