<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Spent a Day Closing Tasks. The Worst Bugs Said Everything Was Fine.
Slug:    a-day-of-closing-tasks-the-worst-bugs-said-everything-was-fine
Excerpt: I stopped building features for a day and asked my agents to close open tasks and
         bugs, with proof for each one. The worst bugs they found were not crashes. They were
         messages that said "received" or "done" before anyone knew it was true.
Tags:    AI Agents, Engineering Judgment, Testing, Operations, WitUS, Learning in Public
authorship: "human-written-ai-drafted"
synopsisPlaceholder: "BAM writes this before publishing."
PUBLISH ONLY AFTER: (1) Work.WitUS task 36 and CentenarianOS task 109 merged with their newest Production deploys green, because the post describes the redirect bypass and the unverified-email sign-in; (2) WitUS Outbox task 23 merged and deployed green; (3) witus checklist 0z8 step 1 done (the Inbox source setting on Stay, RealEstate, Tour and FlashLearnAI), because the post says four apps were dropping messages. Re-read every number on the day against witus checklist 0z7 and /admin/tasks. Facts are from the 2026-12-14 sweep and fix pass (witus checklist 0z7 and 0z8, the task and bug files named there); the two sources were fetched 2026-12-14 and were first found by AI helpers, so they carry [Found with AI]. Links live #30 only.
-->

# I Spent a Day Closing Tasks. The Worst Bugs Said Everything Was Fine.

On Monday, December 14, I told my agents to hold off on new features. The job for the day was to close open tasks and bugs across the WitUS apps, and to write about it.

I run about two dozen small apps. Every action that needs me outside the editor gets a task file: set a variable, merge a branch, run a query, check a page. Those files pile up. That morning my task page showed 621 open.

## The rule for closing a task

A task could close only with proof. A merge had to be on `main`. A deploy had to be green on Vercel. A database change had to show up in a read-only count. My own tick on a checklist was not proof, because I tick things when I think they are done.

Four helpers read every queue in 25 repositories, 520 open tasks in all, and 113 of them stayed closed. Getting there took a second pass over the closures, which reopened six: four where the only proof was a check of mine that had never been written down, and two that an earlier session had closed in November with no evidence at all.

By late afternoon the task page showed 504 open, and that count includes the merge tasks the day created. That part was ordinary work. The bugs were the interesting part.

## What the bugs had in common

There were 27 open bug files at the start of the day. The fixes went out as 33 small branches in 10 repositories, each one tested on a fresh install before I was asked to merge it. While they worked, the helpers found bugs nobody had filed, and the worst of them shared one trait. **Each one reported success before it knew whether it had succeeded.**

**My social posting queue had been dead since September 1.** The WitUS Outbox sends approved posts to a scheduling service called Ocoya. On September 1, Ocoya renamed a parameter on every endpoint that took it, and its changelog says plainly that "the old names were removed rather than deprecated, so requests using them fail rather than falling back" (Ocoya, n.d.). The Outbox kept using the old name, so from that day on, any post it sent would be refused.

That was bad, and what came next was worse. The Outbox has a status check that asks Ocoya whether each post went out. It read the wrong part of Ocoya's answer, so it never confirmed a post at all. The scheduler had run about 17,800 times, and it had confirmed zero posts. Three posts from May still said "submitted." The queue looked busy and was doing nothing.

**Four apps told visitors "received" and threw the message away.** Most of my apps send their contact forms to one inbox. I asked for one marked test message per app. Six arrived. Two did not: a venue inquiry on Stay.WitUS, where the page said "Inquiry received," and a comment on a FlashLearnAI help article, where the app answered that the comment was sent. Both apps, and two more, were missing one setting that names the sender. Without it, the code skips the send and still shows the visitor a thank-you. Three of my own task files said "Env set" for those apps. They were wrong.

**A model I depend on had been deprecated in February.** My triage agent sorts incoming messages with a model from Cerebras. Cerebras announced the deprecation of that model on February 16 and pointed users to a replacement (Cerebras, n.d.). The agent kept asking for the old one, and its fallback quietly answered instead. Nothing failed loudly, so nothing told me.

**A security fix checked one string and returned another.** One of my apps had an open redirect: a link could send someone who had just signed in to another site. The first fix resolved the address the way a browser would, checked that the result stayed on my site, and returned the resolved path. But an address like `/.//evil.com` resolves to `//evil.com`, and a browser reads that as a different site. The check passed and the hole stayed open. A second helper found it while copying the fix into a sibling app, and the fix now refuses any path that resolves to two leading slashes.

**My own tools did it too.** The script that tidies my task queues matched rows to files by part of a name, so it would have filed my main checklist away as done because one row mentioned it. And the command my sessions used to check files for dashes printed zero on every file, dashes or not. On a Mac, the basic `grep` reads `\|` as a literal character, not as "or," so the check could not fail. A helper caught it. (The blog's own checker is a separate program and was fine.)

## What I changed

Every one of these was a check that could not fail. A form that says "received" before it knows. A scheduler that marks a post "submitted" and never looks back. A task file that says "Env set" because someone meant to set it. A gate that prints zero no matter what it reads.

Two rules came out of the day, and one more is on my list:

- **Test every check on something you know is broken first.** A dash check has to print 2 on a two-line file with one dash of each kind before I trust its zero. If a check passes the broken case, it is not a check.
- **Done means proved.** A merge on `main`, a green deploy, a count from the database. My memory and my ticks do not count.
- **Next: a message to a visitor should wait for the result.** If the send was skipped, the app should say so and log why. That one is not built yet. The day was for closing work, not starting it.

In August I wrote that I had [2,085 tests, and none of them opened the front door](/blog/what-my-tests-do-not-cover). This day was the same lesson from the other side. The tests passed and the forms said "received." I had to send a real message through each door and see where it landed.

## References

Cerebras. (n.d.). *Deprecations*. Cerebras Inference Docs. Retrieved December 14, 2026, from https://inference-docs.cerebras.ai/support/deprecation [Found with AI]

Ocoya. (n.d.). *Changelog*. Ocoya REST API documentation. Retrieved December 14, 2026, from https://docs.ocoya.com/changelog.md [Found with AI]
