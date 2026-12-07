<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   A Symlink to Save Disk Space Pointed pnpm at My Real node_modules
Slug:    never-symlink-node-modules-into-a-worktree
Excerpt: Three days after my disk filled up, a helper building in two worktrees linked each one
         to my real node_modules to skip the installs. One build refused the link outright. In
         the other, pnpm set out to remove the modules folder, which through the link was mine,
         and only its own safety check stopped it. Why every worktree now gets a fresh install.
Tags:    AI Agents, Git, pnpm, Node.js, Developer Experience, WitUS
PUBLISH ONLY AFTER: it-was-the-disk-not-the-memory (#162) is live, since this post is its sibling and links it.
-->

# A Symlink to Save Disk Space Pointed pnpm at My Real node_modules

On October 29 my Mac's disk filled up while three helpers were building. Five leftover worktrees of the Learn.WitUS repo, each with its own `node_modules`, held 18 GB between them. I wrote that up in [My Computer Ran Out of Room. It Was the Disk, Not the Memory.](/blog/it-was-the-disk-not-the-memory), and the fix went into every helper brief: check free space before you start, and remove your worktree once your branch is pushed.

Three days later a helper followed both lines that made it into its brief and broke one that hadn't. The note Claude wrote on October 29 already said not to symlink `node_modules` into a worktree for checks, but the brief left that line out.

## The shortcut

On November 1 a helper was adding EPUB downloads to the private library pages of two apps, witus.online and Learn.WitUS. It made a worktree for each from `origin/main`, as it should, and checked the disk: 7.9 GB free. The two real `node_modules` folders measured 681 MB for witus and 925 MB for Learn.

So it skipped the installs. In each worktree it ran a version of this:

```sh
ln -s <the main checkout>/node_modules node_modules
```

A symlink is a pointer. The worktree's `node_modules` was now my checkout's `node_modules`, the same folder my own builds and dev server use.

This was not a new idea in my repos. A Learn.WitUS plan paused on October 13 told the next session to recreate a worktree with a "node_modules symlink if gone." The same plan carried a warning and a way around it: in a worktree, run scripts through `node_modules/.bin/tsx`, because "pnpm refuses a symlinked node_modules." The warning was written down. The habit routed around it.

## Turbopack said no

In the witus worktree, generating a database migration through the link worked. The production build did not. `npm run build` stopped with a Turbopack internal error, and the line that mattered was this one:

```
Symlink node_modules is invalid, it points out of the filesystem root
```

The helper deleted the link and ran `npm ci`. It added 369 packages in 22 seconds, and the build passed.

## pnpm nearly did something worse

The Learn worktree went further. The migration generated fine through the link. Then the helper ran `pnpm typecheck`. Before running the script, pnpm checked the state of the dependencies, and that check started a `pnpm install`. The install set out to remove the worktree's modules directory and rebuild it. Through the link, that directory was mine.

pnpm stopped itself (paths shortened):

```
[ERR_PNPM_UNSAFE_MODULES_DIR] Refusing to remove the modules directory at
".../claude/witus-learn/node_modules" because its resolved target is not a
strict subdirectory of the project root at ".../scratchpad/learn-epub".
```

That check is the only reason this is a post about a near miss. Without it, a helper working in a temporary folder would have removed the dependencies of my main Learn.WitUS checkout, and anything run from that checkout would have failed until someone reinstalled.

The helper removed the link, listed my real `node_modules` to confirm it was intact, and installed fresh with `pnpm install --frozen-lockfile --prefer-offline`. That took 17.5 seconds. By the free-space readings, the witus install had cost about 0.8 GB and the Learn install about a tenth of a gigabyte. Another helper was building at the same time, so those numbers are rough.

## What the shortcut was worth

Here is the trade. The two symlinks saved two installs that took 22 and 17.5 seconds, and about a gigabyte of disk. In exchange they put my working copy's dependencies within reach of two tools that both assume `node_modules` belongs to the folder it sits in. One tool refused the arrangement. The other started to clean up.

A worktree exists so a helper can work beside me without touching my checkout. A symlinked `node_modules` undoes that for the one folder that every install, build and test writes to.

## The rule

That afternoon Claude gave the line a note of its own, and it is short. Never symlink a repo's real `node_modules` into a worktree for builds or tests. Install fresh in the worktree, with `pnpm install --frozen-lockfile` or `npm ci`. If the disk is tight, make a copy-on-write clone instead, with `cp -c -R`.

On my Mac that last one is cheap. The `-c` flag tells `cp` to copy with `clonefile`, and a cloned file shares its data blocks with the original until one of them changes. The worktree gets a folder of its own that costs almost nothing until something writes to it, and nothing that writes to it can reach mine.

The note also says the instruction goes into every helper brief that builds in a worktree, next to running `df -h /` first, since fresh installs do cost disk. A recording plan written since then carries the line as written: "Never symlink `node_modules` into a worktree." Like my rule against stashing, it lives in Claude's notes and in the briefs. It is not yet in the shared rules block that every repo's `CLAUDE.md` gets.

## For anyone running agents in worktrees

- **A worktree is only isolated if everything in it is its own.** Links back to the main checkout put the main checkout in play.
- **Fresh installs are fast with a warm cache.** Mine took 22 and 17.5 seconds with `--prefer-offline`. The disk is the real cost, so measure it before you start several builders.
- **When disk is short, clone, don't link.** On APFS, `cp -c -R` gets you most of the savings, and a write in the clone never reaches the original.
- **A rule in your notes does nothing until it is in the brief.** The helper never saw the line it broke. Copy every rule that applies into the brief itself.
- **Read old workarounds as warnings.** A note that says "use this other command, because the normal one refuses" is telling you the normal one has a reason.
