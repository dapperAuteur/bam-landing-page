<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   Git Can Tell Me What a Migration Says. It Can't Tell Me Whether It Ran.
Slug:    git-cannot-tell-me-whether-it-ran
Excerpt: Twice in three days, my AI builder told me something about a production database that it
         had read from git or from a note, not from the database. One sent me to apply SQL that was
         already live. The other left course pages answering 500. Now any claim about database
         state needs a read-only query, or the words "unknown, run this check first."
Tags:    Databases, Postgres, Verification, AI Agents, Operations, WitUS
PUBLISH ONLY AFTER: #36 "One Sentence I Never Checked" (one-sentence-i-never-checked) and
         #169 "My Migration Job Sets a New Database Password Every Time It Runs"
         (a-new-database-password-every-run) are live, since this post links to both.
-->

# Git Can Tell Me What a Migration Says. It Can't Tell Me Whether It Ran.

A migration is a file of SQL that changes a database: add a table, add a column, add a security policy. The file lives in git. The change lives in the database. Those are two different places, and only one of them is in the repo an AI agent is looking at.

Twice in three days at the end of October, Claude told me something about production that it had not checked against production. Both times it was wrong, and both times I paid for it.

## A June branch and a migration that was "not applied anywhere"

Tour Manager OS is my touring app. Its database is Postgres on Supabase, and until October 30 every migration went in by hand: I pasted the SQL into Supabase's editor or ran it with `psql`.

On October 27 a Claude helper cleaned up old branches in that repo. One was a festival-mode feature from June 1 that I had never merged. It carried migration `053_festival_slots.sql`, which creates a table and two policies. The helper bundled it and wrote me a task. The task said migration 053 "was not applied anywhere" and told me to run `npm run db:push` after the merge.

That sentence sounded checked. It was an inference. The branch had never merged, so the file was not on `main`, so (the reasoning went) the database could not have it. Nobody asked the database.

I pasted 053 into the editor. The table line passed quietly, because it says `create table if not exists`. The first `create policy` failed, because the policy was already there. My next messages were "do 54-95 need to be run too? I ran migration 53. 53 returned an error" and then "These mistakes are expensive. I need you to have a better success rate and lower bug creation rate."

## What the database said

That same day Claude ran read-only queries against production. The `festival_slots` table existed. Both of its policies existed. It held 0 rows. Migrations 054 through 095 were already live too. Nothing needed to run.

The same check found something worse than the wasted paste. The database had no `supabase_migrations.schema_migrations` table. That is the table Supabase's `db push` reads to decide what has already been applied. With no table, `db push` treats every file as new. And `npm run db:push`, the command the task told me to run, was `npx supabase db push`. It would have tried to replay every migration from `001`. Several of the old files seed rows, so a replay would have failed partway or duplicated data.

I don't know when 053 went into production. Git can't tell me either. That is the point.

## Two days later, a secret

On October 29 it happened again in a different shape. Learn.WitUS, my course platform, had just gotten a GitHub workflow that migrates production after every merge that changes a migration. It needs one repository secret, `NEON_DIRECT_URL`. Claude told me the secret was set and that migration 0070 had likely run. It had not checked either one.

The secret was set on a different repo, Invest.WitUS, and never on Learn.WitUS. The migrate workflow failed three times that morning, and the new code went live without its column, so course pages answered 500. A helper working on a nearby fix found it, and `curl` and `gh secret list` confirmed it. The workflow side of that morning is its own story. The part that belongs here is the sentence "the secret is set," which nobody had checked against GitHub. The secret existed, on a different repo.

## The rule

The rule, saved to Claude's memory notes after the first incident and tightened after the second:

- **Any claim that a migration is or is not applied, that a table exists, or that a column is missing, is verified by a read-only query first.** The connection string is loaded from the env file into the shell and never printed.
- **If it can't be queried, the claim is written as "unknown, run this check first,"** with the exact SQL in the task, so I run the check before the change.
- **A previous session's note about the outside world is a lead, not a fact.** That includes notes Claude wrote itself.
- **Before saying a secret is set or a migration ran,** check `gh secret list --repo <repo>` and the workflow's last run.
- **Migration instructions ship a check-first query and are written to be safe twice:** `drop policy if exists` before `create policy`, and `if not exists` on tables and indexes. If 053 had been written that way, my paste would have been harmless.

For 053, the check is two queries inside a read-only transaction, and it changes nothing:

```sql
begin transaction read only;
select to_regclass('public.festival_slots');
select policyname from pg_policies where tablename = 'festival_slots';
rollback;
```

If the first select returns a name and the second returns two rows, the table and its policies are in, which is what my paste tripped on.

This is not a new idea in my rules. My ecosystem rules already say never to assert a value owned by an external system, and they name another app's database schema as one of those values. A database is the most external system my apps have. Git is a record of intentions. The database is the record of what happened.

## What it looks like now

On October 28, the day after the Tour mix-up, Claude surveyed all 26 repos to plan migration workflows. The survey's method section says: "No database was queried: every 'how run today' and 'applied or not' statement below comes from code and notes, so treat database state as unknown until a read-only query says otherwise." That is the rule doing its job in writing. The survey still made useful claims. It just labeled where they came from.

On October 30, when Tour's migrations moved into a GitHub workflow, the workflow needed a starting point: which files to record as already applied. That number came from read-only queries against production for every file from `001` to `097`, not from git. I wrote about that job in [My Migration Job Sets a New Database Password Every Time It Runs](/blog/a-new-database-password-every-run). The same day, `npm run db:push` in that repo was changed to refuse. It now prints "Refused: this project has no Supabase migration history, so supabase db push would replay every migration." and points at the workflow.

My usage reports keep a log of Claude's mistakes. These two are entries M10 and M11. Both started from a sentence that sounded like it had been checked. I wrote about a cousin of this, an unchecked sentence of my own that spread into rules, guides and to-do lists, in [One Sentence I Never Checked](/blog/one-sentence-i-never-checked).

## If you let an AI agent near your databases

- **Ask where a database claim came from.** "The file isn't on main" and "the table doesn't exist" are different sentences.
- **Make "unknown" an acceptable answer.** An agent that writes "unknown, run this check first" with the SQL is more useful than one that guesses right most of the time.
- **Write migrations that survive a second run.** People will paste them twice. So will agents.
- **Remove commands that can do damage on your setup.** A `db push` with no history table is a replay waiting for a tired evening.
