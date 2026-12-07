<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   The Commit That Almost Landed on Main
Slug:    the-commit-that-almost-landed-on-main
Excerpt: Claude writes the code, branches, commits and pushes. I do every merge. On September 7
         I merged a branch on my laptop in the same folder Claude was working in, and its next
         commit was headed straight for main. A short hook stopped it. The three halves of the
         rule behind that hook, and the night the hook turned out to be skipped because it
         wasn't executable.
Tags:    Git, AI Agents, Workflow, Code Review, WitUS
-->

# The Commit That Almost Landed on Main

I run about 25 apps with Claude as the builder. Claude writes the code, makes a branch, commits and pushes. I merge. That split is written into every repository's `CLAUDE.md` as the branch-hygiene rule, and the short version is four words: branch, commit, push, stop.

It sounds like etiquette. It is the only review step in my process. A change I have not merged is a change I have not read, and `main` is the branch production deploys from.

## Half 1: Claude never touches main

The first half went into my witus repo's `CLAUDE.md` on May 1, 2026. Before any commit, Claude runs `git branch --show-current`. If the answer is `main`, it makes a branch first (`feat/`, `fix/`, `chore/`). It never runs `git checkout main && git merge`. It never force-pushes a shared branch. After the push it hands me the branch name and a one-line summary, and stops.

In July the same half gained a line about committing often: at a passing build, a finished sub-step, a green test. Small commits on a feature branch cost nothing, and they mean a dropped session loses minutes, not hours.

## Half 2: I merge between sessions, and sometimes during one

The second half went in the same day. By default I merge pushed branches between sessions, so a new session can assume the last one's work is already on `main`.

The catch is that I don't always wait. Sometimes I merge in the middle of a session, between two of Claude's turns. The rule was written for a merge in the GitHub UI that my checkout later picks up. On September 7 it was simpler: I merged on my laptop, in the folder Claude was working in, and that moved the folder onto `main`. Nothing in Claude's view announces it. If Claude commits again without checking, the commit lands on `main`, and so does the push after it. The result is the one the rule warns about: "The work itself is fine but the merge gate is bypassed and the change skips review."

So the branch check is not something Claude does once at the start of work. It does it before every commit.

## September 7, 18:28

Here is the trap in a real reflog, from my CentenarianOS checkout (my local time):

```
17:52:27  checkout: moving from feat/phase3-drop-shared-surfaces to main
17:53:23  merge feat/phase3-drop-shared-surfaces
18:29:12  checkout: moving from main to fix/restore-task-sync-triggers
18:29:38  commit: fix(db): add a rollback migration for the task-sync triggers
```

At 17:52 I switched that folder to `main` and merged the branch Claude had pushed that afternoon. The session was still open. At 18:26 I came back to it to report a problem, and at 18:28 Claude wrote a rollback for a database migration and tried to commit it, with `git push` on the next line. The folder was on `main`. If the commit had gone through, a database migration I had never read would have been on GitHub's `main` a second later.

It did not go through. The hook printed this and exited:

```
  Refusing to commit directly on 'main'.
  Branch first:  git checkout -b feat/... (or fix/ chore/ docs/)
  BAM merges to main; Claude never commits on it directly.
  Override for a real one-off:  git commit --no-verify
```

Claude's next message began "The hook caught me." The reflog shows the rest: a new branch within a minute, the commit on it, and my merge of that branch at 19:17.

## The hook

A sentence in `CLAUDE.md` is an instruction, and instructions get missed. So on May 30 a file named `.githooks/pre-commit` went into the ecosystem. It is a short shell script. If the current branch is `main` or `master`, it prints that message and exits with an error, and git refuses the commit.

Two details matter.

First, git does not run it on its own. Each clone needs `git config core.hooksPath .githooks` once, so turning it on was a task on my list, not something the file did by being there. Today it is in witus and in 24 of the 26 other repositories on my list, switched on in each of my clones. The two without it are small course landing pages.

Second, a hook can be present and still off. On October 22, Claude committed in a fresh worktree of Create.WitUS, and git printed a hint: "The '.githooks/pre-commit' hook was ignored because it's not set as executable." The file had been stored without its execute bit, so every clone skipped it. For as long as that was true, the guard in that repo did nothing. The fix was one `chmod +x`, on its own branch.

In an August post I counted 21 of these hooks and zero that ran a test ([2,085 Tests, and None of Them Opens the Front Door](/blog/what-my-tests-do-not-cover)). That criticism stands: a branch check is the cheapest thing to enforce. It is also the thing that stopped a real commit.

## Half 3: small branches, one merge

The third half went into the same file on May 5. A session that touches three unrelated things makes three branches, one concern each. At handoff, Claude merges them into one `bundle/<slug>-YYYY-MM-DD` branch with `git merge --no-ff`, resolves any conflicts itself, runs the type check, lint and build on the bundle, pushes it, and files one task for me with the one merge command.

The Create.WitUS hook fix shipped that way. It was one of three small branches that night, next to a docs fix that named the right mail service and a new section for the product plan. All three went into `bundle/create-witus-2026-10-23`, and I merged once.

The rule calls `--no-ff` non-negotiable. It keeps a merge commit for each small branch, so `git log --first-parent` on the bundle reads as a list of concerns. If one turns out wrong, I can find it and revert it alone. A squash would fold all three into one commit and lose that.

## What skipping it costs

Skipping the first two halves does not break the code. That is what makes them easy to skip. What it removes is the one point where a person reads the change before production runs it.

Skipping the third costs time and a test. Six branches are six merges for me, and no build ever saw the six together.

## If you run several repos with an agent

- **Decide who merges,** and write it where the agent reads it at the start of every session.
- **Check the branch before every commit,** not once at the start. Your own merges move the ground under the agent.
- **Back the sentence with a hook,** then confirm it runs. `git config core.hooksPath` should print `.githooks`, and `git ls-files -s .githooks/pre-commit` should start with `100755`.
- **Bundle small branches with `--no-ff`** before the handoff. One merge for you, one line of history per concern.
