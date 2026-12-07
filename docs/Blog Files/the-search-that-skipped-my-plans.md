<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   The Search Looked Complete. It Never Looked in My Plans.
Slug:    the-search-that-skipped-my-plans
Excerpt: My planning notes live in a plans/ folder in every repo, and git ignores every one
         of them on purpose. So the default search tools skip them too. On September 18
         a search for one of my app ideas came back looking complete. The rule
         that came out of it: where plans live, how to search them, and why a miss proves
         nothing.
Tags:    AI Agents, Developer Experience, Git, Search, Workflow, WitUS
-->

# The Search Looked Complete. It Never Looked in My Plans.

I build my apps with Claude as the builder, across 27 repositories. Most of what I know about those apps is not in the code. It is in planning notes: the plan for a feature, the analysis of an idea, the task I still owe, the draft of a post. Those notes live in one place in every repository, a folder called `plans/`.

And in every one of those repositories, git ignores that folder.

## Where plans live, and why git ignores them

The convention is short. Every implementation plan goes in `./plans/` and is named `NN-description-of-plan.md`: a two-digit number, then a kebab-case description. The next plan takes the next number. Three sub-folders hold the rest: `plans/user-tasks/` for things only I can do (each one numbered, with an index), `plans/bugs/` for bug reports, and `plans/future/` for parked ideas.

The number is there so a plan can be named in one breath. A task can say "see plan 32," and the next session can find it with a glob.

The folder is gitignored on purpose. These are working notes: half-made decisions, task lists, and guesses I have not checked yet. Some of my repositories are public, and in at least one of them the house rules say outright that `plans/` must never be committed. Anything that has to be tracked, like the shared rules every repo carries, lives in `docs/` instead.

When I counted on December 7, there were 4,527 markdown files under `plans/` across those 27 repositories. Git tracks 24 files in those folders. Everything else has no git history, and most of it exists only on my disk.

## The search that looked complete

On September 18 I mentioned an app idea to Claude: live stats for high school lacrosse. I said it was written down somewhere in the ecosystem.

Claude searched with `rg`, ripgrep, using its defaults. It found a few code files that mention lacrosse: a course, a form. None of them was in a `plans/` folder, and the search never said it had skipped those folders. By default ripgrep respects `.gitignore`, so it had passed over every `plans/` folder in 24 repositories. The result looked complete. It was not. `git grep` and `git log -S` have the same blind spot, because they only search what git tracks. So does editor search, in most setups.

A tool that skips a folder does not report that it skipped it. It reports what it found in the places it looked. A partial result from a search that never looked in the notes reads exactly like a full result from a search that looked everywhere.

This time Claude caught it. It reran the search with the ignore rules turned off, and that search looked inside every `plans/` folder. It found lacrosse course notes, but no write-up of the app idea anywhere on disk. The only trace of the idea was a placeholder line on the intake survey of BrandAnthonyMcDonald.com, "A live stat-tracking app for high-school lacrosse broadcasts," added in May. That was the true answer: here is everything that exists; where else should I look? The first search could not have given it, because it never opened the folders where a write-up would have been.

Then I told Claude what I should have written down long before: "most things I mention will be in plans dir of this or another app and not tracked in git." Until that day, no rule an agent reads said so.

The idea was folded into the analysis I was already writing that day, a school sports stats app scored with my app-idea rubric, where lacrosse became one of the slices worth testing.

## The rule

The rule went into the shared block that every repository's `CLAUDE.md` carries that same day, as version 2 of the block (commit `697a004`). It says:

- Search with `rg -uu`, or `rg --no-ignore`, `grep -r` or `find`, which do not read `.gitignore`.
- Skip the folders that are noise: `node_modules`, `.next`, `.git`, worktrees and virtualenvs.
- Search this repository first, then every repository on the ecosystem list.
- "A miss from a git-aware search proves nothing." If the full search also misses, say what was searched and ask me where it lives. Do not conclude it was never written.

The flag is worth one sentence. ripgrep's own help says a single `-u` "is equivalent to `--no-ignore`" and two "is equivalent to `--no-ignore -./--hidden`" (Gallant, 2024), so `-uu` also searches hidden files. Three would add binary files, which I do not want.

The difference is not small. For this post I ran both searches for "lacrosse" across my code folders, with the same exclusions. The default found 20 files. `rg -uu` found 103, and 46 of those were inside `plans/` folders. That is today's count, and most of those plans files were last changed on or after September 18, so it measures the gap, not what the first search missed.

## The last line: untracked means unrecoverable

The same rule ends with a line that sounds like housekeeping: "Untracked also means unrecoverable: git can't restore an overwritten plan, so read before replacing."

Git is my undo button for code. It is not one for plans. If a session overwrites a plan file with a fresh version, the old one is gone. There is no commit to go back to. So an agent reads a plan before it replaces it, and it never assumes an old copy survives somewhere.

I learned the expensive version of this in August, in the Learn.WitUS repository. A research agent ran in an isolated git worktree, and its only output was files in `plans/`. Because that folder is ignored, the worktree looked unchanged, and an unchanged worktree is cleaned up automatically when the agent fails. The research went with it. The note from that day reads: "That is how the first photography run was lost."

The same blind spot shows up anywhere a tool decides what matters by asking git. A cloud session that clones a repository gets only what is committed, so it cannot read any plan. A cleanup job that checks for changes sees none. A search sees nothing. Each tool is doing its job correctly. The job just does not include the folder where I keep everything I have not decided yet.

## How it holds up

The convention is not perfect in my own repository. The witus `plans/` folder still has one file named by date, `2026-04-27-track-e-launch-prep.md`. It is older than the convention, which went into the shared blocks on May 30.

The search rule is in the block every repository's agent reads before it starts. When I say "the plan for X" or "that idea I had," the first move is a search that can see the folder, across every repository, before anyone answers. When the search finds nothing, the answer is a list of where it looked and a question for me.

## If you run many projects with an AI agent

- **Decide where notes live and make it the same everywhere.** One folder name, one naming pattern. An agent can only search where it knows to look.
- **Know what your search tools skip.** If notes are ignored by git, they are ignored by most search defaults. Put the right flag in the agent's standing instructions, not in your memory.
- **Treat an empty result as a question.** "Nothing found" is only true for the places that were searched. Ask for the list of places.
- **Back up what git will not.** Ignored files have no history. Read before overwriting, and save long agent output to disk as it is produced, not at the end.

## References

Gallant, A. (2024). *ripgrep* (Version 14.1.1) [Computer software]. GitHub. https://github.com/BurntSushi/ripgrep
