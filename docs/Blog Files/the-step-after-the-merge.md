<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   The Step After the Merge Is Now a Workflow, Not Something I Remember
Slug:    the-step-after-the-merge
Excerpt: Migrations, seeds and content syncs all have to run after a deploy, and for months I ran
         them by hand. After one evening of pasting a production connection string four times, I made
         it a rule for every repo: a workflow runs the step, a runbook keeps the manual way, and the
         admin gets a Run button. The first repo to adopt it went red three times in one morning,
         and that taught me the order the steps go in.
Tags:    Operations, GitHub Actions, Databases, DevOps, AI Agents, WitUS
PUBLISH ONLY AFTER: #161 "I Stopped Pasting Database URLs Into My Terminal"
         (i-stopped-pasting-database-urls-into-my-terminal) is live, since this post links to it.
-->

# The Step After the Merge Is Now a Workflow, Not Something I Remember

Most of my apps have a step that has to happen after the code ships. A migration adds a table. A seed loads the courses. A sync copies documents into the admin library. The code can be correct and the page can still fail, because the database it talks to has not caught up.

Claude writes almost all of the code in my ecosystem of apps. It writes the migrations too. But for months, running them was my job. Claude pushed a branch, I merged it, and then I was supposed to remember to open a terminal and run the step against production. "Supposed to" is the weak part of that sentence.

## The evening it became a rule

On October 28 I was working on Invest.WitUS, the Django app I am building to learn Python. Every Vercel variable on that project was marked Sensitive, so `vercel env pull` and `vercel env run` could not hand the database URL to a command. The only way to migrate was to paste the production connection string into a terminal. That evening I did it four times, and a missed migration left pages answering 500.

The fix for that one app is its own post, [I Stopped Pasting Database URLs Into My Terminal](/blog/i-stopped-pasting-database-urls-into-my-terminal). The same night I asked for more than a fix. My words to Claude:

> "make this an ecosystem rule: any migration or similar dev step that needs to happen after a new deploy should be automated, include backup manual instructions/process, and a button on the witus admin page to run it from there."

It became version 9 of the shared rules, the block of house rules that a script copies into every repo's `CLAUDE.md`.

## What the rule says

"Step" means anything that must run after a deploy: database migrations, seeds of reference data, search or cache rebuilds, content syncs. Each one gets four things.

1. **A workflow.** A GitHub Actions file runs the step on the push to `main` that changes its inputs, using a `paths:` filter (the migrations folder, the seed data). It also has `workflow_dispatch`, so it can run on demand. A concurrency group keeps two runs from overlapping. If a secret is missing, it fails closed with an error that names the secret. It writes what it did to the run summary, and it is safe to run twice.
2. **Secrets by pipe.** The connection string goes in by piping one CLI into another, `neon connection-string ... | gh secret set NEON_DIRECT_URL`, so the value never lands on my screen, in a file or in shell history.
3. **A manual fallback in a tracked runbook.** The repo's `docs/` runbook has the exact laptop commands for the day the workflow breaks. A fallback written only in a gitignored plan does not count.
4. **A Run button on the witus.online admin.** One page lists every app's steps, shows each one's last run, and dispatches the workflow through GitHub's API, writing an audit row for every click.

There is one more clause I care about most. A session that adds a migration to a repo with no workflow adds the workflow in the same change, plus the runbook section and an operator task for me to set the secret. The rule cannot wait for a cleanup sprint that never comes.

## The survey before the rollout

Before anything was copied, Claude did a read-only survey of the 26 repos on my list. The biggest load was Learn.WitUS: 181 migration files and about 15 production seed scripts, all run from my laptop. The witus repo had two databases, and one of them is the identity database behind sign-in for every app. A bad migration there would break sign-in everywhere, so its migrations stay additive: new tables and new nullable columns only.

The survey also found where automation would hurt. Learn.WitUS seeds wrote lessons with an upsert, and teachers can edit lesson text in the app. An automatic seed on every merge would have quietly replaced their edits. So the first Learn.WitUS workflow migrated only, and the seeds stayed manual.

## Three red runs in one morning

Learn.WitUS got its migrate workflow on October 29. The workflow was right. The secret it reads, `NEON_DIRECT_URL`, had been set on Invest.WitUS and never on Learn.WitUS.

That morning three merges went to Learn.WitUS's `main`. Each one started the migrate workflow, and each run failed at the step named "Require NEON_DIRECT_URL", at 13:57, 14:21 and 14:38 UTC. That is the job doing what I asked. It refused to run without its secret.

But Vercel deploys the same push whether the workflow is green or red. The second merge carried code that reads a new column, `courses.owner_only`, from migration 0071. The code went live. The column did not exist. At 14:43 UTC the course pages were answering 500.

The fix took two commands: pipe the direct connection string into `gh secret set`, then start the workflow by hand. The fourth run, at 15:12 UTC, went green.

The merge task, written the day before, said to set the secret before the merge, "or the first run fails red". It also expected the damage to stay small: one button answering 500 until the migration ran. A fix merged that morning made every course query read the new column, so every course page, lesson and course API went down with it. And that day Claude had told me the secret was set and the migration had likely run, without checking. That mistake has its own rule. What I took from the workflow side is narrower. Failing closed protects the database from a half-configured job. It does not protect the site from code that needs the migration. The secret is an operator task, and it has to close before the merge, not after.

## Seeds, once they were safe

Learn.WitUS's course seed became automatic on November 2, after the seeder changed. It now skips every lesson edited in the app since the last seed and warns that lesson's author, so a merge can no longer overwrite a teacher. The seed workflow also waits for the same commit's migration run before it writes anything, because a seed must not race the migration that adds its columns.

Some seeds still run by hand, and the seed workflow's header says why: some read files that are not in git, so a runner on GitHub does not have them. A step whose inputs are not in the repo is not a post-deploy step.

## Where it stands

Today I count ten post-deploy workflows on `main` across seven repos: two in `witus` (the site database and the identity database), three in `witus-learn` (migrate, seed, and a certificate backfill), and one each in `invest-witus`, `contractor-os`, `ride-wit-us`, `tour-manager-os` and `fit-t-cent-assessments`. Several other repos still migrate by hand, and each gets its workflow the next time a session adds a migration there.

The Run button is not built. The design is written down: a registry of steps, one GitHub token limited to running Actions on the listed repos, and an audit row written before each call so a failed dispatch still leaves a trace. Until it ships, the Actions tab's Run workflow button does the same job.

What did ship is a way to notice. My deploy-metrics page on the witus.online admin counts a failed migrate or seed run as a failed deployment, even when Vercel shows the deploy green. An hourly alarm emails me when a production deploy or a post-deploy workflow has been failed for more than 60 minutes. On October 29 I learned about the 500s only because a helper working on another fix found them. Now the red run comes to me.

## If you run many apps with an AI builder

- **List what runs after the deploy.** If it lives only in your head, it will be missed on a tired night.
- **Make the job refuse to run half-configured.** Then make sure something tells you it refused.
- **Set the secret before the merge.** The workflow's first run is the merge.
- **Automate a seed only once it can't destroy someone's edits.** A job that runs on every merge has to be safe on every merge.
- **Keep the manual way written down, in git.** The day the workflow breaks is the day you need it.
