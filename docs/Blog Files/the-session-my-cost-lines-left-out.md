<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   My Cost Lines All Left Out the Same Session
Slug:    the-session-my-cost-lines-left-out
Excerpt: My posts end with what the work cost, priced from the helper agents that did it. None of
         them counts the session that briefed those helpers, reviewed their branches and kept my
         checklist. Once I counted everything that ran under it, cost per change roughly
         tripled. Since November 9 that session has a running tab by date, and a post can
         cite it as its own labeled number.
Tags:    AI Agents, Costs, Claude Code, Solo Engineering, Learning in Public, WitUS
PUBLISH ONLY AFTER: #199 (deploy-frequency-is-free-when-agents-write-the-code) is live, since this post links it and cites its first reading.
-->

# My Cost Lines All Left Out the Same Session

As of December 7, 37 of my blog drafts end with a section called "What this cost." It gives a number in credits for the helper runs that did the work. A credit is 1 US dollar of API list price, not what my subscription bills, and the posts price their runs with one usage method over my local transcripts.

Those numbers are real. They are also incomplete, and 11 of those drafts name what is missing. A typical line reads: "Not counted: the coordinating session, which I don't price per task, writing this post, and my time."

This post is about that coordinating session, how big the gap turned out to be, and the tab I keep for it now.

## What the coordinating session does

I work with one long Claude session open, and much of what it does is not writing features. It reads my message, breaks the work into jobs, writes a brief for each, and starts helper agents to do them. When a helper finishes, the coordinating session reviews the branch, runs the checks again, bundles small branches into one for me to merge, files the task I have to do by hand, and updates my checklist.

A helper's cost is easy to price, because a helper usually does one task. The coordinating session handles many jobs a day, often in the same reply. Splitting one response across three tasks would be a guess dressed up as a number. So the posts left it out, said so, and moved on.

## The question that exposed it

On November 9 I asked whether the posts about some security bugs would include what each bug cost to create and what it cost to fix. In the same message I asked for something else: a running tab of the coordinating sessions' costs, because they weren't in any task's number. My words were that it "should show by date as costs increase."

The next day I got a measurement of how much the cost lines were missing. I had built a page that tracks delivery metrics across my apps, with cost per change beside them. The story is in [Deploy Frequency Is Free When Agents Write the Code](/blog/deploy-frequency-is-free-when-agents-write-the-code). Its first reading covered 30 days:

- **3,281 credits** spent in all.
- **2,209 of them** were logged under the coordinating session, and 1,439 of those came from helpers it had started.
- **About 2.67 credits per change**, counted directly against each app.
- **About 8.16 credits per change** with the coordinating session's line spread across the apps.

Same work, same month, roughly three times the cost per change, depending on whether what ran under the coordinating session is counted. The tab I describe below, priced later, puts the coordinating session's own responses from October 14 through November 10 at about 843 credits. The helpers were never the whole bill.

## The tab

The tab is one markdown file in my hub repository, `plans/usage-reports/coordinating-sessions.md`. It has one section per session, and one row per date:

| Column | What it holds |
|---|---|
| Date | My local date |
| Responses | API responses that day |
| Credits that day | Priced with the same method as every cost line |
| Running total | The sum so far |

The method is the one my posts already use: one record per API response, priced from a cached table of list prices, grouped by day. A small script runs it over the session's transcript, so filling in the tab is one command and a paste, not an estimate.

The tab back-fills from the start of the session it tracks, so its rows begin before the request. So far:

- **29 dated rows**, from 9.60 credits on October 14 to 13.83 on December 1.
- **1,105 credits** over 3,609 responses in total.
- **The most expensive day** was October 27, at 90.13 credits over 299 responses. The cheapest was November 5, at 8.46.

Below the table sit separate lines for helpers the session started, each marked "helper only," so nothing is counted twice. One of them shows how the two numbers relate: a wave of research packets and course briefs on November 24 and 25 cost 217.80 credits across its helpers, while the coordinating session's own rows for those two days were 40.00 and 65.13.

## What changed in the posts

Nothing about the old cost lines was wrong. They price what they say they price. What changed is that a post can now add a second number: the coordinating session's cost for the day the work happened, cited from the tab and labeled as that. A day is the smallest unit I can price honestly for that session, so the label says "that day," not "this task."

Two drafts show why the line matters. One is a fix that used no helper runs, the other a feature built in the coordinating session, and both cost lines say "not priced on its own." With the tab, those posts can name the day's number instead of nothing.

## What the tab still gets wrong

- **It is only as current as the last run.** The rule is to update it at the end of a session and whenever a cost line is written. The last row is December 1. As I write this, it is December 7.
- **A day is coarse.** If the session spent a morning on one app and an evening on another, the tab can't tell them apart.
- **Some responses have no price.** 27 of them in this session are placeholder rows with no model recorded, and they are counted as zero.
- **List price is not my bill.** Credits say what the work would cost at API rates. My plan bills differently, and the provider's invoices are the billing record.

## If you run agents that run agents

- **Price the orchestrator.** The session that plans, reviews and merges is a cost center, and it can be the biggest one.
- **Label it apart.** Don't fold it into per-task numbers with a guessed split. Give it its own line.
- **Use the same method everywhere.** A separate tab is only comparable if it is priced the same way as everything else.
- **Track by date.** Running totals by day show the trend, and a day is a unit you can defend.
- **Say what you left out.** "Not counted" is better than a number that pretends to be complete.
