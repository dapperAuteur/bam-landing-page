<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   A Front Door for My Own Documents, and the Number That Walked Past It
Slug:    a-front-door-for-my-own-documents
Excerpt: I keep a private library of documents about my own work, and one index that says
         what each is for and which to read together. It comes with a ritual: fix the
         record first, re-check every number from the code, name each file by the date it
         is current as of. What the ritual catches, and the old number it missed because
         it lived in two web pages instead of a document.
Tags:    Documentation, Knowledge Management, AI Agents, Workflow, Accuracy, WitUS
PUBLISH ONLY AFTER: the "70+ articles" lines are fixed in bam-landing-page app/projects/page.tsx
         and witus app/learn/research/page.tsx, and the paragraph below that says they still
         carry it is changed to the past tense; and ledger #36 (one-sentence-i-never-checked)
         is live, because this post links it.
-->

# A Front Door for My Own Documents, and the Number That Walked Past It

Besides the apps, I keep a library of long documents about the work: a chapter for each app, a commercial playbook, rubrics for vetting app ideas and courses, a ledger of every blog post, and a verified record of what is true about me and my products. The index lists 24 entries now. Most are markdown files with a PDF beside them, and many have an EPUB too, because I read long documents on an e-reader.

In August that library was a folder of files with no way in. Every document was useful to someone who already knew it existed.

## One index that says which job each document does

On August 10 I added one more document, `00-library-index.md`. Its first paragraph sets its job: "This is the front door. Every other document in the library has one job; this one says which job, when to reach for it, and which documents work as a pair."

The pairing is the part I use most. The index has short paths through the library for common tasks. Recording a video: the content calendar for what is scheduled, the app chapters for the topic, my narrative prep for the story, and last the verified record, so I do not overclaim. And the one that settles arguments: is this safe to publish? The verified record's anti-fabrication rules are checked first, then a second document's honesty guardrails. "If neither supports the claim, it does not ship."

## The weekly ritual

The index also defines a ritual, ten steps, meant for once a week:

1. Collect the week's work: new repos, shipped features, published posts.
2. Update the verified record first. The index says why in five words: "It is upstream of everything."
3. Update the app chapters, then the other documents that depend on them.
4. Bump each changed document's version line and add a row to its version history.
5. Rename every changed document to today's date.
6. Re-render the PDFs, re-sync the copies I read in my admin, and update the index itself.

That is the short form. The line under the steps is the one that matters:

> **numbers are re-verified, not copied forward.** Migration counts, test counts, product counts, and endpoint counts all move. Each has a source of truth in the code, and the code wins.

## Why numbers get re-checked, not carried

Numbers drift faster than anything else in these documents.

The first version of my verified record said I had eight products, 84 database migrations and no Playwright tests. When I rebuilt that section from the repositories themselves, the record's own note says it plainly: "the code says otherwise."

On August 11 the test count was re-verified from the code: 252 test files and 2,085 declared test cases, up from 251 and 2,080 in the earlier count. That number became the title of a post the same day, [2,085 Tests, and None of Them Opens the Front Door](/blog/what-my-tests-do-not-cover). It was right on that day.

In December the record's test count changed three times in four days: 8,073 declared JavaScript and TypeScript cases in 23 repositories on December 3, then 8,370 across 24 repositories on December 4, then 8,413 on December 6. Copying any of them forward a week later would have made it wrong, quietly, in a document that looks authoritative.

## The date in the filename means "current as of"

The filenames carry a date prefix, like `2026-12-06-blog-ledger.md`. Until August 11 that date meant the day the file was created. The index explains why that was wrong: "a document rewritten yesterday still read as `2026-04-27` and looked three months stale next to a file that had not been touched since it was made. That is backwards."

So the prefix now means "current as of." Seven documents were renamed to their true last-update date that day. Sort the folder by name, and the freshest work is at the bottom. One detail keeps the renames safe: only the date changes. The part after the date stays the same, because the sync to my admin identifies each document by it, and a new name would make a duplicate instead of an update.

## Open flags: what not to quote yet

The last section of the index is a table of known accuracy problems, carried until they are fixed: "Anyone writing from the library should know them before quoting a number." One says that two of my apps still share one database, with the exact wording to use until a planned split really happens. I wrote about how that one started in [One Sentence I Never Checked](/blog/one-sentence-i-never-checked). Another says "merged" is not "live" for several sign-in changes and migrations, so the documents say "built and merged" until production is confirmed.

A flag is cheaper than a correction. It costs one row, and it stops the wrong sentence before anyone writes it.

## Where the ritual slipped

I checked the library against its own rules on December 7. It did not pass everywhere.

**It is weekly in name.** The October 5 refresh read every repository's merges since August 7, about two months of work in one pass.

**The index is behind on itself.** Its top line says version 2.32, dated November 16. Its own version history has rows for 2.33 and 2.34, the last on December 6. Its table of what is current lists the index as current as of October 27.

**The record has two copies, and the rule says keep them identical.** One lives in a working folder and one in the library. Eleven versions of the first, 2.4 to 3.4, landed between December 1 and December 6 before the library copy caught up on December 6. They match now.

**And one number walked right past it.** The record described my blog as "70+ articles." On December 3 the record's article count became the live count, 30, because most of what I have written is unpublished drafts, and the next day its portfolio line followed. That was the ritual working: record first.

But on December 7 the code behind two public pages still says "70+ articles": the projects page on BrandAnthonyMcDonald.com and a research page on witus.online. The ritual's downstream steps name documents. Neither page is a document in the library, so no step ever reached them. The record was right. Two copies of the old number, in places people actually read, were not.

The fix is a step the ritual does not have yet: when the record changes a number, search every repository for the old one, code included, not only the documents the index lists.

## If you keep documents about your own work

- **Give the pile one front door.** A short index that says what each document is for, and which ones to read together, is worth more than one more document.
- **Name the upstream document and update it first.** Everything else copies from it.
- **Re-derive numbers from their source every time.** A number copied from last week's document is last week's number.
- **Let the filename tell the truth about freshness.** "Current as of" beats "created on."
- **Keep a list of what you know is wrong.** Then search for the old wording everywhere, not just where you expect it.
