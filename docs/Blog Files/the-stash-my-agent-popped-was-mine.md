<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   The Stash My Agent Popped Was Mine
Slug:    the-stash-my-agent-popped-was-mine
Excerpt: The day after a stash swallowed my agents' work, Claude ran one chained command to move
         a small script onto a new branch. The stash step failed, its error went to /dev/null,
         and the pop that followed applied my own day-old auto-stash instead: 13 conflicted
         files. Why agents no longer stash in my repos.
Tags:    Git, AI Agents, Debugging, Learn.WitUS, WitUS
PUBLISH ONLY AFTER: the-stash-took-my-agents-work (#72a) is live, since this post is its sequel and links it.
-->

# The Stash My Agent Popped Was Mine

In [I Rebased Instead of Merging. The Stash Took My Agents' Work With It.](/blog/the-stash-took-my-agents-work) I wrote about a stash git made in my Learn.WitUS checkout on October 14. Its name was `Auto stash before merge of "fix/length-balance-batch-3" and "main"`, and it held sixteen course files of unfinished agent edits. I got the work back by the stash's ID and saved it on a branch "so it could not be popped by accident."

The work was safe. The stash entry was still in the list, on top. The next afternoon it was popped by accident.

## One chained command

On October 15, Claude had written a small script for Learn.WitUS, `scripts/notes-show.ts`, a read-only export of one course's notes, plus two script lines in `package.json`. My checkout was on `main`. House rules say that work goes on a branch cut from `origin/main`, so Claude wrote one chained command to get it there. The first two steps:

```sh
git stash push -q -m "notes-show wip" -- package.json scripts/notes-show.ts 2>/dev/null;
git fetch -q origin && git checkout -q -b chore/notes-show-script origin/main && git stash pop -q && ...
```

The rest of the chain added the files, committed, pushed and switched back. The plan was simple: park the two files, make the branch, bring the files back, commit.

## What actually ran

The first step failed. `scripts/notes-show.ts` was a new file that git had never tracked, and `git stash push` given a path it does not track refuses the whole command. Reproduced in a throwaway repo with a new file named `newfile`, the message looks like this:

```
error: pathspec ':(,prefix:0)newfile' did not match any file(s) known to git
Did you forget to 'git add'?
```

That message went to `/dev/null`. The next step was joined with `;`, not `&&`, so the chain kept going. No stash had been made.

The checkout to the new branch worked, and it carried the uncommitted `package.json` edit and the untracked script along, as git does with changes that don't conflict. Then `git stash pop` did what pop always does: it applied the newest entry in the list. The newest entry was not Claude's. It was mine, from the day before.

Sixteen course files from a day-old auto-stash landed on a branch cut from the current `main`. Thirteen of them conflicted. The pop failed, the `&&` chain stopped there, and nothing was committed or pushed.

## Three minutes, start to finish

Claude saw it in the output and stopped. Before changing anything, it read the state: the branch name, `git stash list`, `git status --short`, and counts. Thirteen unmerged files, my auto-stash still at `stash@{0}`, the new script untracked.

That second detail is what made the recovery simple. When `git stash pop` hits a conflict, it does not drop the entry, so my sixteen files were still safe in the stash. The new branch held nothing of value, only the conflicted copy. Claude reset that branch to `origin/main`, added the two `package.json` lines again, committed the script, and pushed `chore/notes-show-script`. The stash list still had four entries, the same four as before.

My mistake log puts the window at 19:09:37 to 19:12:45 UTC: five model responses, 1.31 credits. A credit there is one dollar of API list price, not what my plan bills.

## Why my repos are full of stashes

`git stash list` in that checkout today shows five entries. All five are named `Auto stash before merge of ...`, and they run from July 17 to October 21. Each one is a stash that a merge on my laptop made because the folder had uncommitted changes at the time. All five are still there. They sit in one list that every worktree and every session in the repository shares.

So in my repos, `git stash pop` applies whatever happens to be on top unless the one running it has just looked. An agent that assumes its own push worked has not looked.

## The rule now

Claude wrote the rule into its notes at 19:12 UTC, right after the reset. It is short:

- **No `git stash push` and `git stash pop` to carry work across a branch switch** in my repos.
- **Run `git status --short` and `git stash list` before any branch work.**
- **To move uncommitted edits to a new branch, just switch** with `git checkout -b <branch> origin/main`, which carries edits that don't conflict, or copy the files out and back.
- **Never hide git's stderr** with `2>/dev/null` on a command whose failure changes what the next command does.
- **If a pop ever conflicts, stop and diagnose.** The stash is still there.

A one-line summary of that note loads at the start of every session I run from my witus repo, which is where I start the sessions that reach across repositories, and the full note is one file away. It is not yet in the shared rules block that every repo's `CLAUDE.md` gets.

Writing this post also turned up an older note in the same folder. It describes a recipe for rolling a rules change out to many repos, and for a repo sitting on a feature branch it says: `git stash push -- CLAUDE.md`, switch, `git stash pop`. That recipe predates October 15 and contradicts the rule. It has to change too.

## Quiet output is not safe output

The deeper lesson is about `2>/dev/null`. Agents add it to keep output short, and most of the time that does no harm. Here it removed the one line that said the plan had already failed, and the `;` after it meant no later step could notice. The pop then did its job perfectly, on the wrong input.

## If your agents run git in your checkout

- **Look at `git stash list` in your own repos.** If it is not empty, assume an agent's pop will find your entry first.
- **Join dependent git steps with `&&`, never `;`.**
- **Trim output with `-q` or `| tail`,** not by throwing stderr away.
- **Recover by reading first.** A conflicted pop leaves the stash in place, so there is time to look before you reset anything.
