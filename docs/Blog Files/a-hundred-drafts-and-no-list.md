<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   My Blog Had 100 Finished Drafts and No List of Them
Slug:    a-hundred-drafts-and-no-list
Excerpt: In October my blog had 27 live posts and 100 finished drafts. 38 of the drafts had
         no task to publish them, 34 failed the blog's own rules, and nothing listed them
         in one place. The ledger I built that day, the rule that keeps it current, and
         why a post counts as published only when the live feed says so.
Tags:    Writing, Workflow, AI Agents, Content Operations, WitUS
PUBLISH ONLY AFTER: ledger #171 (merged-is-not-done) is live, because this post links it.
-->

# My Blog Had 100 Finished Drafts and No List of Them

I write about the apps I build, usually the same day the work happens, with Claude drafting from the commits and logs while the details are still fresh. Each draft lands as a markdown file in the repository behind BrandAnthonyMcDonald.com, in `docs/Blog Files/`. When the branch merges, a build step copies each new file into the site's admin as an unpublished draft. Then I publish it, or I don't.

For months, "or I don't" had no record.

## What the count found

On October 14 we built one list of every post. Building it meant reading the live feed, every draft file on `main` and on the branches that had not merged yet, and every task queue that mentioned a post. Then the blog's checks ran over every waiting draft.

The numbers:

- **27 posts were live.**
- **100 finished drafts were waiting.**
- **38 of those drafts had no publish task at all.** Most were already sitting in the admin as drafts. Nothing pointed at them, so nothing would ever bring them up.
- **34 drafts failed the blog's own rules.** All were written before I stopped using em dashes, and most carried between 1 and 19 each. Three used phrases on the blog's list of machine-writing tells. Two had no header, so the importer skipped them.

None of that was hidden. Every file was in the repository. But "what is the next post?" had no answer, because the question needed every draft, its branch, its gate and its check result in one place, and they were spread across one repository's files, another's tasks, and several branches that had not merged.

## The ledger

The fix was a document, not a feature. It lives with my other private playbooks as `plans/playbook/*-blog-ledger.md`, and it has three parts:

- **Part 1:** every live post, in publish order, with its date.
- **Part 2:** every waiting draft, numbered in the order I would publish them. Each row has the app it is about, the branch it is on, its publish task, its gate (what has to be true before it can go out), and whether it passes the checks.
- **Part 3:** how to add a post.

The date in the filename means "current as of," so the newest file is the one to read. Today it is dated December 6 and runs to post #211.

## The rule that keeps it current

A list like this decays the first time someone forgets it. So the ledger came with a rule, added to the shared rules every one of my repositories carries, the same day:

1. **Read the ledger before writing a post.** Don't write a topic twice. Link to a live post instead of repeating it.
2. **Add every new draft in the same session it is written,** at the next number in Part 2, after any post it links to.
3. **Write drafts in a git worktree on a `content/` branch,** so my own checkout is untouched, make them pass the checks before they count, and file each one's publish task, with its gate, the same session.
4. **After any edit,** rename the ledger to today's date, update its row in the library index, and re-render its PDF.
5. **"Published" means live, not merged.**
6. **Order is my call.** A session can propose a position. The ledger records my order, not the session's.

Rules 2 and 3 are the ones that fix October. The 38 untasked drafts happened because writing a post and tracking a post were two separate steps, and the second one got skipped. Now they are the same step.

## The checks became one command

The day after the ledger, the checks became a script, `scripts/check-blog-drafts.mjs`, in the site's repository. A draft passes when its header parses, its body compiles with the same MDX compiler and remark-gfm plugin the site uses, its prose has no em dash, en dash or double hyphen used as a dash, and it has none of the phrases on the tells list. Code, URLs and the References section are skipped, because a dash inside quoted code belongs to the source, not to me.

The cleanup pass that followed fixed 25 drafts. Seven of the 34 failures turned out to be false positives: dashes inside quoted code, kept as they were. Two files were not posts at all. Two posts were held for their content, not their punctuation: one needed references and five factual fixes, and the other made a claim that an official outline contradicted.

This post went through the same command before it went anywhere.

## Published means the feed says so

Rule 5 is the one I would argue for hardest.

Merging a draft does not publish it. The site hides any post whose status is `draft`, and there is no scheduled publishing, so each post takes one Publish click from me. A session that sees a merged branch and writes "published" in the ledger has written down a guess.

The ledger's test is the site's own feed, `https://www.brandanthonymcdonald.com/feed.json`, which lists every public post with its date. A row moves to Part 1 only when I say a post is live or the feed lists it. This is the same lesson as [My Task List Said Merged. Two Apps Were Still Running the Old Code.](/blog/merged-is-not-done): the last step I take with my own hands is not the last step.

The feed also corrected the ledger itself. On December 3 a check against the feed found 30 live posts, not 27. Three older pages, two on statistics and one on science, migrated from an earlier version of the site, were in the feed but missing from Part 1. They are in it now, in date order.

That count reached past the blog. The verified record I keep of my own work, which every portfolio line, bio and post is checked against, used to describe the blog as "70+ articles." On December 3 and 4 it switched to the live count, 30, because most of what I have written is still unpublished drafts. It goes up as posts go live, not as drafts merge.

## What the ledger does not do

It does not publish anything. On November 3 I wrote, "none of the posts are published," and asked for an order to release one a day. The ledger now has a release calendar on top: 132 posts over 49 days, with the gated posts listed separately along with what each one waits on. When I checked the feed on December 7, it still listed 30 posts, the newest from August 11. The calendar is a plan. The clicks are mine, and I have not made them.

So the ledger answers a narrower question than I wanted, and it answers it: what exists, where it is, what it waits on, and what goes next. Before October 14 I could not answer any of those without an afternoon of searching.

## If you write with an AI agent

- **Count what exists before you write more.** Drafts are cheap when an agent writes them. An untracked draft is work you paid for and cannot find.
- **Make tracking part of writing.** If adding the row is a later step, it is a skipped step.
- **Let the live system define done.** For a blog, that is the public feed. Not the merge, not the admin, not the task file.
- **Put the checks in a script.** A rule an agent has to remember is weaker than a command that fails.
