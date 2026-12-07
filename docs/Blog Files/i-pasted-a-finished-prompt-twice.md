<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Pasted a Finished Prompt Twice in Three Hours
Slug:    i-pasted-a-finished-prompt-twice
Excerpt: I kept every cloud coding prompt in one file, and that file listed finished jobs beside
         open ones in the same format. On October 21 I reached for two prompts that had already
         run and merged. The rule that came out of it: after every cloud response, the prompts
         file is updated in the same turn, and every prompt carries an ID, a title and
         everything the session needs.
Tags:    AI Agents, Claude Code, Workflow, Prompting, Solo Engineering, WitUS
PUBLISH ONLY AFTER: #147 (spending-an-expiring-cloud-credit) is live, since this post links it.
-->

# I Pasted a Finished Prompt Twice in Three Hours

In October I had a $250 credit for Claude Code cloud sessions with a deadline on it. How I spent it is in [$250 of Cloud Credit, Three Weeks to Spend It, and the Last $7](/blog/spending-an-expiring-cloud-credit). This post is about one file from that work and the rule that now governs it.

The setup: a cloud session works in one repository and sees only what is pushed to it. So I prepared every job locally and kept the prompts in one file, `02-cloud-session-prompts.md`, in my hub repository's planning folder. One section per job. I opened the file, copied a block, pasted it into a new cloud session, and waited for a branch.

## October 21

Late that afternoon I pasted the prompt for the first offline fix in Learn.WitUS, my course platform, into my local chat and asked whether it was the next one to give the cloud. Claude's answer:

> No. That's the first offline-fix prompt, which already ran and became PR #1, merged on October 21. Running it again would redo finished work on an old branch.

Less than three hours later I did it again with a different prompt, the offline follow-ups. That one had also run. It was PR #6, merged on `main` as `c47b0ada`. The reply said what had gone wrong: "The prompts file hadn't marked it done."

Two minutes after that I wrote the rule:

> ok, update the prompt file to show what's done and what's next with updates on prompt based on cloud response as a rule, going forward, please

Neither paste cost anything, because both times I asked in my local chat before starting a cloud session. That was luck, not a system. The file listed finished jobs and open ones in the same format, and from the outside a finished prompt looks exactly like a ready one.

## What happens after every response

Now, whenever a cloud session reports back, the prompts file is updated in the same turn, before anything else:

1. **Save the response.** It goes into a `cloud-responses/` folder beside the prompts file, named by job. That folder holds 24 responses now.
2. **Update the status table** at the top of the file. One row per job: ID, title, repository, status, and the result, meaning the PR, the merge commit and the cost when the session reported one.
3. **Mark the section done.** Its heading becomes `DONE, do not run`, with the PR and the merge. The file also says, in plain words, what pasting a done section does: it "redoes finished work on an old branch."
4. **Rewrite the next prompts from what came back.** If the branch was merged, the next session starts from `main`. If the session opened research questions, they get answered locally first, because the cloud session can't browse. If it reported a failure, the next prompt deals with it.
5. **Refresh the "Run next" list**, and put the exact next prompt in the reply, so I don't go looking for it.

## An ID and a title on every prompt

Soon after, I asked for one more thing: a title on each prompt, to help track them. Every block now opens with an ID and a title line, and the status table has a matching ID column. A real one:

```text
[C07] CREW-04 session 2: finish and rename to Cinema-look camera rig
```

The series are C for general cloud jobs, Q for quiz batches, W for Create.WitUS, E for ElementaryMBA and L for later jobs. An ID is never reused. From then on, the saved responses carry the same IDs in their file names, so a prompt, its status row and its response match in one search.

## Every block stands alone

The other half of the rule came from a mistake in my own prompt. The first quiz-rewrite prompt said to work on "the four files in batch 1 below." The list sat in a table in the prompts file, outside the block I pasted. The cloud session never saw it, so it stopped and asked, and offered alphabetical choices. Taking those would have made the batches overlap and left some files in none. I picked "Other" and typed the four names myself.

A cloud session sees two things: the text I paste and the repository. It never sees the prompts file. So no prompt points at anything outside its own block. All 16 quiz prompts were rewritten that night as complete blocks, each naming its four files on its first line. The last one to run opens with its ID and its four files, then this line:

```text
Repo: dapperAuteur/witus-learn (attach it before anything else; this session pushes a branch and opens a PR there).
```

It also says, inside the block, that `plans/` is gitignored and not in the session's copy, and to skip any step in the repository's instructions that needs it.

## What a duplicate costs when nobody asks first

My two pastes were caught. A different duplicate wasn't. A second chat for quiz batch 1 ran after the first one had already finished. The first had pushed its branch and opened its PR about 90 minutes before. The second started four helper agents, one per course file, and one of them finished rewriting 130 answer options. Then its first push was rejected, because the branch already existed. It found the open PR, stopped its other three helpers, checked the PR against the request, and pushed nothing.

That session did the right thing once it noticed. But it noticed after it had spent part of a session redoing a job. A status table can't stop a session that is already running. It is the thing I read before I start one.

## Where it ended

By October 25 the status table showed $7 of credit left and about $243 spent across about thirty sessions. The last quiz batch ran on that $7, the "Run next" list was closed, and the remaining batches moved to local work. When I wrote the credit post, I wrote it from that table, not from memory.

## If you run coding agents in the cloud

- **Update the queue when the result arrives.** Not once the day is over. The next paste may come sooner than that.
- **Make done look different from ready.** A word in the heading is enough, as long as it is always there.
- **Give every prompt an ID.** Responses, branches and merges are easier to match to a number than to a description.
- **Write each prompt for a reader who has nothing else.** No "below," no "as discussed," no table it can't see.
- **Let each response rewrite the next prompt.** A merged branch, an open question or a failure changes what the next session should be told.
