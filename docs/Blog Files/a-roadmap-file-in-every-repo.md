<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   Where Do My Apps Stand? One File in Each Repo, If the Repo Has One
Slug:    a-roadmap-file-in-every-repo
Excerpt: On October 29 I asked where eight of my apps stood, and the answer took an evening of
         reading repos. Now every repo is supposed to keep a docs/roadmap.md in one format, and an
         admin page reads them all from GitHub. Why the rule exists, what the page caught on day
         one, and why 16 of 26 repos still have no file on main.
Tags:    Project Management, Documentation, AI Agents, GitHub, Workflow, WitUS
-->

# Where Do My Apps Stand? One File in Each Repo, If the Repo Has One

On October 29, 2026, I typed one question to Claude: "status of anatomy app planning, fitness assessment app, contractor separation from centos, ridewitus, staywitus, real estate, tour, invest on their roadmaps."

Eight apps. The answer became a 388-line ebook in my library called "Eight Apps, One Evening." Its stated purpose was to answer my question "from the repos, not from memory." That meant reading each repo's code, task queue, plans and recent commits, app by app, because no single place said where any of them stood.

It was a good answer. It was also an evening of work to answer a question I ask often, and I have about 26 repos.

## The format

The same night, each of those apps got a tracked file, `docs/roadmap.md`, in one shared format. (The anatomy tool has no repo, so its file lives in the witus repo. The assessments app's file sat there too until its own repo joined the list on November 1.)

```
---
app: <slug>
name: <display name>
stage: idea | vetted | building | alpha | beta | live | paused | retired
url: <optional>
updated: YYYY-MM-DD
---

## Live now
## In progress
## Next
## Backlog
## Blocked on
```

The header at the top is machine-readable. The five sections are plain bullet lists, one line per item, with a plan or task number when there is one. A section with nothing in it is left out rather than filled with "None."

The stage list grew by one the next day, when I moved two apps to waitlist signups. `alpha` now sits between `building` and `beta`.

## The page

Also that night, the witus.online admin got a page, `/admin/roadmap`. It reads every app's roadmap file from the `main` branch on GitHub, through a fine-grained token that can only read. One table shows each app's stage, how many items are live and in progress, the next item, how many are blocked, the date it was last updated, and a stale flag. On a phone the table becomes cards. Results are cached for an hour, with a Refresh button for when I have just merged something.

The page knows its list of apps from a registry in the witus repo: 29 entries. They are the 26 repos that carry my shared rules, the witus repo itself, and two products with no repo of their own, whose roadmaps are meant to live in witus (one of them has its file so far). A check script fails CI if the registry and the repo list disagree.

The rule that keeps the files current went into my shared rules as version 10, at 11:24 pm, one minute after the page's commit:

1. **Update the file in the same change** that ships a feature, starts a branch of planned work, adds a backlog item, or hits or clears a blocker. Set `updated` to today and change `stage` when the app moves on.
2. **A new app gets one on day one.** It became step 12 of my onboarding list for new products.
3. **One line per item, plain words.**

## What the page caught on day one

A file with a bad header does not crash the page. It becomes a red card under "Files that need fixing." The first red card was WitUS Inbox, as expected: its file predated the format.

Inbox had a roadmap before any of this. It was added on April 30, 2026, with the repo's changelog. It had no header, so the parser could not read a stage or a date. And its last change was on August 5, in a commit titled "remove em-dashes from reader-facing prose and UI strings." Punctuation. Nobody had updated what the file said in about six months, and the commit log made it look touched.

The file was rewritten in the shared format the next day. Its `updated` line now says December 4.

That August commit points at a weakness in the stale flag. The page calls a roadmap possibly stale when `main` has commits more than 14 days newer than the file's last change. A sweep that fixes punctuation across a repo resets that clock without changing a single item. The flag catches files nobody touches. It cannot tell whether the person who touched the file read it.

## Files the page cannot see

Three repos ignore their whole `docs/` folder, which means a roadmap can exist on my machine and not on GitHub.

- **Stream.WitUS** had a local file at that path, a build log git never saw, so nothing reached `main`. A shared-format roadmap was tracked on October 31.
- **Work.WitUS** tracks chosen files inside the ignored folder, so its roadmap had to be added with `git add -f`.
- **Learn.WitUS** ignores the folder on purpose. Its roadmap is a local progress tracker that says at the top, "this file is gitignored." It is kept current; its last update was December 6. The page shows that app as having no roadmap at all.

A file in a folder git ignores is invisible to everything that reads from GitHub. It looks fine on my machine, which is the one place I would check.

## How far the rule got

On November 3, five days after the rule, a survey for another plan counted `docs/roadmap.md` on disk in 10 repos and missing in 15.

On December 7, I counted again from my local copies of each repo's `main`, all fetched in the last two days. Ten of the 26 repos have the file on `main`. Sixteen do not. Eight of the ten are repos seeded for the October 29 question. The other two are Inbox and Stream.

So the rule works where a session created the file. Most of the other 16 repos saw real work after the rule: 29 commits on my site's repo and 14 on the triage agent since October 30, not counting merges. None of those sessions created the file. "Update it in the same change" assumes the file exists, and "a new app gets one on day one" covers new apps only. No step says to create one in an app that already exists, so nobody did. The missing files are a backlog, and like any backlog, they wait until someone writes the task.

## Why it is still worth it

The question I asked on October 29 now has a page with roadmaps for 12 of the 29 entries it lists, including all eight I asked about. For those, I can open one table on my phone and see the stage, what is next, and what is blocked, without asking anyone to read a repo for me. The file is plain markdown, so an agent starting work in that repo reads the same thing I do.

Without the file, the only way to know where an app stands is to ask, and the answer costs an evening.

## What I would tell someone running many projects with AI agents

- **Put status in the repo, in one format.** A shared header lets one page read every project. Free-form notes need a person to interpret them.
- **Read it from where it ships.** My page reads `main` on GitHub, not my disk. That is what exposed three ignored folders.
- **Make bad files loud, not fatal.** A red card for a broken header got the Inbox file fixed the next day, and the rest of the page kept working.
- **Know what your stale flag measures.** Mine measures commits, not reading. A punctuation sweep can fool it.
- **Count coverage, and file a task for the gap.** A rule that says "update the file" never creates one in a repo that lacks it.
