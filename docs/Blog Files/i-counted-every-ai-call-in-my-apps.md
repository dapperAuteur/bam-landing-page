<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Counted Every Place My Apps Call an AI Model. There Were 84.
Slug:    i-counted-every-ai-call-in-my-apps
Excerpt: Building a lab about AI guardrails made me ask whether my own apps had them. So I listed every place
         my code calls an AI model: 84 of them across 14 repositories, each with the same seven questions.
         The list found a fallback setting that broke every run while a health check said all was well, one
         shared key behind 14 steps, a nightly job erasing another app's data, and a mistake made by the audit
         itself.
Tags:    AI Agents, AI Governance, Software Engineering, Audits, Learning in Public
CONFIRM BEFORE PUBLISHING: the sentences "It has since been fixed" (nightly job) and "I rotated the keys anyway" are true only once tasks 166 and 165 are done; if either is not, rewrite that sentence.
PUBLISH ONLY AFTER: witus task 166 (nightly sync) is fixed and deployed; the unused public AI endpoint in bam-landing-page is removed or locked; witus task 165 (key rotation and test-row cleanup) is done. This post describes those problems, so it must not go live while they are open. Re-check every "still open" line on publish day.
-->

# I Counted Every Place My Apps Call an AI Model. There Were 84.

I have been building a [teaching lab about AI guardrails](/blog/i-built-a-lab-to-feel-ai-guardrails): human
approval, saved progress, limits on what each step can read, and a record of every decision. Halfway through,
the obvious question landed. Do my own apps have those guardrails?

I run more than twenty small products, and many of them call AI models. I did not know how many places, which
provider each one used, or what happened when one failed. So I made a list.

## How the list was made

I searched every repository for the code that talks to AI models: the libraries that call model providers,
the web addresses those providers use, the names of model families, and the names of the settings that hold
their keys. Then every hit was read by hand, because a search finds words, not behavior.

Two rules for the search: read the names of settings, never their values, and do not call any model.

For each place the code calls a model, the list answers the same questions:

1. Which provider and model, and which key does it need?
2. Is there a backup if that provider fails, and is the backup tested?
3. Does a person approve before the result does anything in the outside world?
4. What data can the step read?
5. Is the model's answer checked against a schema before it is used?
6. Is the call logged or traced?
7. What happens when it fails: a clear error, a quiet default, or nothing at all?

## The count

84 places in 14 repositories. More than a dozen of my other repositories make no model calls at all. The largest single
app has 17 by itself.

The count matters less than the questions. Here is what they found.

## A backup that broke everything

Two of my agents have a setting that lists backup providers, so that if the main one fails, another takes
over. In both, turning the backup on broke the agent completely.

The cause was one line. The code wrapped the main model and its backups together, then asked the wrapped
version for structured answers, the kind that come back as checked fields instead of loose text. The wrapped
version did not support that. Every step failed on every call, not only when the main provider was down.

Worse, it failed quietly. One agent fell back to its safe default answer, "other, no action," every time, and
its health check kept reporting success. The other saved its report anyway and returned a success code. Two of
its tests were failing on the main branch, and nothing ran those tests automatically.

This is exactly the "quiet default" in question 7. A safe default is a good idea. A safe default that hides a
total failure is not. The fix is small: a test that builds the backup chain with two fake models and asks for a
structured answer. I had that test in a later rewrite of one of these agents and not in the originals.

## One key, fourteen steps, zero requests

I keep one shared key for one of my model providers across all my apps. During the audit that key's limit
was zero requests a minute. Not low. Zero.

Fourteen steps depend on it, with no second provider for any of them. Course chat, help search, document
uploads and an index rebuild all stop or quietly get worse. Another provider sits alone behind 31 steps. Across my apps,
four different setting names hold keys for that one provider, so a key change could easily miss one.

Sharing one key was a decision I made to stay inside a provider's limit on how many keys an account may have.
It still makes sense. What I had not done was write down what breaks when that key does.

## A nightly job erasing another app's data

Two of my apps still share one database while I split them apart. One app's nightly job rebuilds its help
articles for AI search. It does that by deleting every row in the help table, then adding back its own. The
other app keeps its help articles in the same table. So every night, the second app's help search likely lost
its knowledge, and it could not rebuild it, because rebuilding needs the provider whose key was at zero.

No AI made a bad choice here. The bug is plain code that predates the shared table. But it sits on an AI path,
which is why the list found it. It has since been fixed so each app only replaces its own rows.

## AI output that reaches people with no review

The list has a column for question 3, approval. Several steps send AI output straight to other people:
generated study decks that can be shared publicly, an automatic photo filter with no undo, and suggestions
shown to users. None of these is dangerous on its own. All of them are places where a wrong answer reaches a
person with nobody in between, which is the exact thing my lab teaches people to look for.

## The audit made a mistake too

To check one agent's behavior, the audit ran its tests. The plan was to run them offline, with every key
blanked out. A quoting mistake in the command meant the blanking did not happen. The tests loaded the real
settings, connected to a real database, created and deleted some test records, and left a few behind. As far
as I can tell no message was sent and no model was called, but I cannot prove the second part.

A search during the same audit also printed some secret values to the screen before secret files were
excluded from it. Nothing was saved, and I rotated the keys anyway.

I am including this because it is the most useful lesson in the whole list. My Python projects block the
network and the database in their test setup by default. My older TypeScript projects load real settings if
they find them. That difference decided whether a mistake in one command could touch real systems. Tests should
be safe to run by accident.

## Keeping the list honest

A list in a notes folder goes stale the day it is written. The plan is to move it into a file the repository
tracks, one entry per AI step with the seven answers, and add a check that fails when the code has a model call
the list does not know about. The rule that goes with it: a change that adds a model call adds its row, with
its backup, approval, validation, logging and a test, in the same change.

## What I would tell anyone with AI in production

- Count your model calls. You will find more than you think.
- For each one, ask what happens when the provider fails, and test that path, not just the happy one.
- Watch for safe defaults that hide total failures. Check that your health checks can fail.
- Write down which steps share a key or a provider. One outage should not surprise you twice.
- Make your tests safe to run by accident.

The guardrails I put in the lab are the same ones this list asked about. The lab is simulated. This list was
not.
