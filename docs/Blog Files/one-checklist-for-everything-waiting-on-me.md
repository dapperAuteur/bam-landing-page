<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   My To-Do List Lived in 26 Folders and a Chat. Now It Is One File.
Slug:    one-checklist-for-everything-waiting-on-me
Excerpt: Everything an AI builder can't do for me becomes a task file in one of 27 repositories,
         and the reminders used to arrive scattered through long chat replies. On October 31 I
         asked for one markdown checklist with the steps for every item. It passed a thousand
         lines in ten days, two writers collided in it, and now only one agent writes it.
Tags:    Workflow, Operations, AI Agents, Solo Engineering, WitUS
PUBLISH ONLY AFTER: #171 (merged-is-not-done) is live, since this post links it.
-->

# My To-Do List Lived in 26 Folders and a Chat. Now It Is One File.

Claude writes most of the code in my app ecosystem. It branches, commits and pushes. Anything only I can do becomes a task file: merge a branch, set a secret, change a dashboard setting, run a command against production, make a decision. Each repository keeps those files in its own `plans/user-tasks/` folder, with an index whose rows say what each task blocks.

That rule is sound. The trouble is where I read the results. There were 26 of those queues that fall (27 now), and the reminders reached me in chat, at the end of long replies, mixed in with everything else the session had to say.

## The night it stopped working

On October 31 I stopped all new work and had Claude reconcile every open task against GitHub, Vercel and the databases. That story is in [My Task List Said Merged. Two Apps Were Still Running the Old Code.](/blog/merged-is-not-done) Part of that story was my own list: the same tasks were on it twice, in different words, and some of the questions I was supposed to answer lived one link away from the task that asked them.

That night I typed this:

> move the list of things for me to do to 1 md file with a checklist and info about how to do it.

The same message reported several finished tasks back by number, one of them as "Work.WitUS task 21, step 7." That was the habit the file was meant to end. I was tracking progress in chat replies, and a chat reply scrolls away.

## What an item looks like

The file is `plans/user-tasks/00-bam-checklist.md` in the hub repository, and its opening line said what it is for: "One page with everything waiting on you, in order, and how to do each."

Every item is a checkbox with four things under it:

- **Why** it exists.
- **What it blocks** if I don't do it.
- **The exact steps or commands**, ready to paste.
- **A link** to the task file in the repository that owns it.

The sections are in do-order. "Do now" splits into fixing what's broken or blocks a deploy, decisions I owe, and calls, recordings and long-running work. Then "Coming next," where the steps get added when they're ready, and "Over time."

A real one from November 9: every GitHub workflow in the Learn.WitUS repository had started with zero jobs during one minute, so the production migration never ran, and new sign-ups could fail until it did. The item said why, gave one command to re-run the migration workflow, and said what to expect: `completed success`.

## Notes go in the file, answers go in place

I don't reply to the checklist in chat anymore. I write under the item. On that migration item I pasted the command's output and wrote, "should I mark it complete?"

The answer landed directly under my note:

> Claude, 2026-11-09: yes. The re-run finished `completed success` at 20:48 UTC

followed by the migration count it had checked, and which item to do next. Every note I leave gets read before the next reply and answered where I left it. In chat, Claude points at the file instead of re-listing everything.

Ticking a box doesn't close anything by itself. Claude checks the evidence first: the merge on the remote, the green deploy, the migration record. The current file says it plainly about one batch of closures: "Nothing was closed on a tick alone."

## It grew, so it splits

By November 10 the first file was 1,048 lines, and most of its items were done. I asked for the open items to move to a new file. The old one became the archive, with a note at the top pointing forward, and nothing in it was deleted.

The second file ran from November 10 to November 16 and reached 1,708 lines. The third started on November 16 and is close to 1,000 lines as I write this. The rule for the next split is the same: start a new number, keep the old file as the archive, never delete history.

Size wasn't the only problem. I had been pasting command output into the middle of numbered steps, and the page got hard to read. On November 18 it was rewritten clean, and the top of the file now says where output goes: under a `command response:` line at the end of an item, not inside its steps.

## Two writers, one file

The checklist is a plain file that I edit in my editor and Claude edits on disk. That broke twice.

On November 1 my editor warned me the file had changed on disk while I had unsaved edits open. Claude saved its own version to a scratch file, told me to save mine, and stopped writing to the checklist until I had, so it could add only its new items to my version and change nothing I wrote.

On November 10, with helpers running in parallel, two checklist items got overwritten by concurrent edits, and the session had to repair them.

So the checklist has one Claude writer now. Only the coordinating session, the one I talk to, writes it. Helpers report back to that session, and it updates the file in the same turn: when a task is filed, when one is verified done, when a helper finishes.

## What it doesn't replace

The per-repository task files still exist, and every item links to one. The operator-task rule still applies in every repository. The task page in the witus.online admin still syncs from those queues. The checklist is the index I actually work from: one page, in order, with the steps on it.

## What skipping it costs

Without one list, the same task shows up twice in different words, and I do it twice or skip it twice. A question one link away doesn't get answered. A "done" I report in chat never reaches the task it closes. None of those failures throws an error. They just cost days.

## If you run many projects with AI agents

- **Give yourself one page.** The agents can keep a queue per repository. You need one list, in order.
- **Put the how-to inside the item.** If you have to open three files to learn what "set the secret" means, the item waits.
- **Answer in the file, not in chat.** A note under the item is still there tomorrow.
- **Verify before ticking.** A tick is where checking starts: look at the merge and the deploy before closing anything.
- **Archive instead of deleting.** When the file gets long, move the open items forward and keep the old file.
- **One agent writes it.** Two agents editing the same markdown file will eventually lose something, quietly.
