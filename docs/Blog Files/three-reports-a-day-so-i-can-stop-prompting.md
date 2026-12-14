<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   Three Reports a Day So I Can Stop Prompting
Slug:    three-reports-a-day-so-i-can-stop-prompting
Excerpt: Every answer from my AI sessions ended with a long summary, so I spent my days reading
         summaries and typing the next prompt. Now a report comes three times a day instead:
         facts a script computes, judgment that has to cite those facts, and the decisions I
         owe, in the order of what they block.
Tags:    AI Agents, Operating Model, Project Management, Automation, WitUS, Learning in Public
authorship: "human-written-ai-drafted"
synopsisPlaceholder: "BAM writes this before publishing."
PUBLISH ONLY AFTER: the first real status report has been sent (witus plan 44, build order step 1, and the operator tasks its section 7 lists: the Kindle approved sender, the three Vercel variables and the launchd approval, and the merge with its migration run and the Production deploy green; plan 44 numbers them 174 to 176, but witus 174 was already the admin-tasks merge on 2026-12-13, so use the numbers actually filed). Re-read on the day against `gemini/witus/plans/44-status-reports.md`: rewrite "Where it stands" with the first report's date and what it flagged (counts only, no addresses, no job-application details); change the benchmark numbers if section 4 was recomputed; if the server fallback (phase 2) shipped, say so. Never print an email address. Links nothing.
-->

# Three Reports a Day So I Can Stop Prompting

Most of my apps are built by AI agents that I start, brief and check. For months, every answer from those sessions ended with a summary: what changed, what was pushed, what was waiting on me. The summaries were how I learned what had happened. So I had to be there to read them, and then I had to type the next prompt.

On December 13 I wrote down what I wanted instead: "This will allow me to work on other tasks like publishing blog posts and applying for jobs, editing videos and not get stuck prompting."

The answer is a status report, three times a day. This post is the design, decided that day and written up as plan 44 in my main repository (`gemini/witus/plans/44-status-reports.md`).

## When and how it arrives

- **Three times a day:** 7 am, 1 pm and 7 pm Eastern.
- **Skipped when nothing changed.** An empty report is not sent.
- **One email, short enough for a phone.** The full report rides along as a PDF.
- **The same full report goes to my Kindle** as an EPUB, because I cannot open EPUBs on my phone and I read long documents on the Kindle.

The addresses live only in the server's settings. They are never written into code, a log or a chat.

The report also replaces the end-of-prompt summaries. Chat answers get short. The report is the record.

## What is in it

The sections come in a fixed order. A section with nothing in it is left out.

1. **What Claude did** since the last report: branches pushed, with how many lines changed and how each was tested; tasks closed; documents written; helper runs and what each cost.
2. **Decisions for you.** Each one is a question with its options and a recommendation, ordered by what it blocks: anything holding up a deploy or a launch first, then a feature, then decisions that only block other decisions. This is the section I read on my phone.
3. **Waiting on you:** things to do, not decide. Merges with their one-line command and whether the deploy is green, dashboard steps, approvals.
4. **Bottlenecks:** failed or stale deploys, broken workflows, tasks open more than 14 days, bugs nobody has picked up, helpers stuck on a usage limit or a missing secret.
5. **Roadmap and drift:** for each app, which line of its roadmap the work served, and what work served no line at all.
6. **Scope creep.** I agreed to a strict definition: any branch, helper run or document that cannot be traced to a task number or a plan number. Each item says what it was and what it cost, and I say keep, park or stop.
7. **Costs:** today's spending by app, the running total, and flags (more on those below).
8. **Blog:** live posts, drafts waiting and their gates, and code that shipped with no post written about it yet.
9. **Job applications:** one small table that Claude and I both keep.
10. **Tutorials and recordings,** and **11. Bugs,** new and closed.

## Facts first, then judgment

I was offered three designs: a report computed on the server, a report written by a scheduled AI session, or both. I picked both.

**The facts are computed.** A script gathers everything that can be counted: the task lists of every app, the branches waiting to merge, the state of each deploy, the cost records, the blog ledger, the job table, new bug files, and which repositories have a roadmap. It writes them to one file, and every fact gets an ID.

**The judgment is written,** by a Claude session that runs on a schedule. But sections 4 to 6, the ones with opinions in them, must cite the ID of the fact each line rests on. If a bottleneck cannot point to a fact, it does not go in the report. Nothing is written from memory.

**The sender lives on my server.** The session hands the summary, the PDF and the EPUB to my admin site, which stores the report, mails it and keeps a history page. The keys stay on the server.

## The weak spots I already know about

- **14 of my 27 repositories have no roadmap file yet.** The drift section cannot judge work against a roadmap that does not exist, so for those apps the report will say "no roadmap on file" instead of guessing.
- **The writer runs on my Mac.** If the Mac is asleep, there is no report. The second phase adds a check on the server 15 minutes after each slot: if no report arrived, the server sends one from the facts it can see by itself, labeled as server-only, with no judgment sections.

## How the cost flags were set

I did not know what a normal day should cost. My words: "let's look at history and then create a benchmarks." So the plan read the usage archive I already keep. A credit there is one US dollar at the AI provider's list price.

| What | Median | 90th percentile | Highest | First flag | Hard flag |
|---|---|---|---|---|---|
| One helper run (13 recorded) | 16.1 | 74.4 | 217.8 | above 40 | above 75 |
| One working day of my main session (43 days) | 28.0 | 59.7 | 90.1 | above 60 | above 90 |
| One report run (new) | | | | above 3 | above 5 |

The median is the middle value: half the runs cost less, half cost more. The 90th percentile is the cost that nine runs in ten stay under.

The highest helper run, 217.8 credits, is the real lesson in that table. It was five helpers writing course source packets, and usage limits stopped and restarted them twice. A report that flags anything above 75 would have shown me that run the same day.

These flags are a starting line. The report records every run, and after 30 days the benchmarks get recomputed from what actually happened.

## Where it stands

The design was approved on December 13, and step one is to build the fact script, the report procedure, the sender and the history page, then send the first report by hand to prove the whole path works.

## What's next

After 30 days I recompute the cost benchmarks from real reports and decide whether to add an audio edition for the drive to a broadcast. The test of the whole idea is simple: a week from now, do I spend my mornings editing video and applying for jobs, or still reading summaries?
