<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   One Rules File, 26 Repos, and the Afternoon It Wrote an Old Version Everywhere
Slug:    one-rules-file-twenty-six-repos
Excerpt: The house rules my AI agents follow live in one file. A script copies them into 26 repos
         as a marked, versioned block, then branches, commits and pushes each repo so all I do is
         merge. On December 5 that took 47 seconds. On October 15 the same tooling wrote an old
         version into 24 repos and left me with merge conflicts in about 11. What I changed, and
         what is still not guarded.
Tags:    AI Agents, Developer Experience, Git, Automation, WitUS
-->

# One Rules File, 26 Repos, and the Afternoon It Wrote an Old Version Everywhere

Every repo in my WitUS ecosystem has a `CLAUDE.md` file. It is the first thing an AI coding agent reads when it opens the repo: which app this is, how to branch, where tasks go, what never to do. Most of that text is the same in every repo, because the rules are mine, not the app's.

For a while I kept those rules the obvious way. One file held paste-ready blocks, and each repo got a copy. In July a review of the copies found the branch rule and the task rule word for word identical in four repos, and a note that any change had to be pasted again into about 18. That is not a system. That is a chore that waits to be skipped.

## One file, one block, one command

Since July 4, 2026, the rules live in one file in the hub repo, `docs/shared-rules.md`. The shared part sits between two markers:

```
<!-- BEGIN:witus-shared-rules v12 -->
...
<!-- END:witus-shared-rules v12 -->
```

Two scripts move it.

- `sync-claude-rules.mjs` reads the block and writes it into every repo listed in `docs/ecosystem-repos.json`, replacing the old block between the markers. Everything above the block stays the repo's own: the line that says which app this is, and its stack notes. The sync never commits.
- `propagate-claude-rules.mjs` runs the sync and then does the git work. With no flag, it only shows what would change. With `--write`, it opens a `chore/update-shared-rules-<date>` branch in each repo whose `CLAUDE.md` changed, commits that one file, and pushes. It won't commit in a repo sitting on a feature branch, though the new block is still written into that repo's `CLAUDE.md` as an uncommitted change. It never merges. Merging is mine.

The registry lists 26 repos today.

Why copy the text in at all, instead of having each file import the shared one? The plan from July answers it: an import would point at a path on my machine, and that path means nothing in a cloud session, a CI run or a fresh clone. A copied block works anywhere the repo does.

## The version number

The marker carries a version. The rules are at v12 now. The recent ones, from the hub's git log:

- v6 and v7, October 15: the preview-branch cleanup rule, then one Neon key per project.
- v8, October 22: the email rule.
- v9, October 28: post-deploy steps run by a workflow, not by hand.
- v10, October 29: every repo keeps a roadmap file.
- v11, October 31: sync the task lists at the start and end of every session.
- v12, December 5: CentenarianOS sends email through Resend, as my one deliberate exception to the Mailgun rule.

On December 5 the propagate run for v12 made its first commit at 10:29:33 and its last at 10:30:20, Eastern time. That is 25 repos branched, committed and pushed in 47 seconds. The 26th, CentenarianOS, got its own commit 31 seconds later. All 26 have v12 on `main` today.

That is the good day. Here is the bad one.

## October 15: the old block, everywhere

That afternoon v7 was finished, but it sat on its own branch in the hub repo. Another command running at the same moment had switched the hub's checkout to a different branch, one cut from `main` before v7, so the rules file on disk still said v5.

A command meant to update one repo ran the sync without limiting it to that repo. The sync reads the rules file from whatever is checked out in the hub, and it replaces any block whose text differs. It does not compare version numbers. So it wrote v5 into 24 repos.

Claude caught it and reverted 23 of them in about two minutes. Nothing in those 23 was committed. The 24th was not so lucky: its branch had already been committed and pushed with a message that said v7, over a file that said v5. A follow-up commit fixed it, with a message that says what happened: "the previous commit carried v5 by mistake."

## October 15: three branches, one block

The second failure surfaced that evening, and it cost more.

Several repos had more than one rules branch open at once: one from September 18, one from the blog-ledger rule on October 14, and the new one from October 15. All three rewrote the same block. Each was fine alone. Merged together, they conflicted, in about 11 repos.

Fixing it took two stretches of work, one that evening and one the next day. One repo was still broken the next day because its local `main` held rules commits that had never been pushed. The rest were bundled by eight helper agents, one branch per repo. My usage report puts those two stretches at about $21.57 and $38.04 at API list prices, which is not what my subscription bills, but it is a fair measure of the work.

## What changed

- **One rules branch per repo, sometimes.** If a repo's checkout is sitting on an older `chore/update-shared-rules-*` branch, the script now commits there instead of opening a second one. Being honest about the timing: this went in that same afternoon, hours before the conflicts showed up, and it would not have stopped them. It only notices an older branch that is checked out, and it only knows its own branch name. The October 14 branch had a different name.
- **Both markers carry the version.** The version bumps had only been changing the opening marker. The closing one still said v5 until a commit that evening fixed it.
- **Rule changes wait for each other.** There is now a file of parked changes. On December 7 I asked for a theme switch rule and said not to bump the rules for it alone. It rides with the next real change, so 26 repos take one propagation instead of several.
- **I run the script.** My assistant's notes now say it never runs the propagate script; I do. The hub's own onboarding text still describes a session running it, and that line is next.

## What is still not guarded

The sync still compares text, not versions. Run it from an older checkout and it will write an older block again. The preview does print a line per repo like `updated (v7 → v5)`, and that arrow is the thing to read before adding `--write`. A check that refuses to write a lower version number would be a few lines. I haven't written it yet.

## If you keep rules for many repos

- **Keep one source and copy it mechanically.** Hand-copies drift one repo at a time, and you find out when an agent follows the old rule.
- **Put a version in the marker, at both ends.** It turns "is this repo current?" into a text search.
- **Let the script push, never merge.** 47 seconds of automation still ends at a human merge, and that is the point.
- **One open rules branch per repo.** Two branches that rewrite the same block will conflict, every time.
- **Know where the script reads from.** Mine reads whatever is checked out. That one fact explains the whole bad afternoon.
