<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Asked for a Post About Every Piece of Work. I Had to Ask Again, Twice.
Slug:    write-the-post-when-the-branch-is-pushed
Excerpt: On September 2 I told my AI assistant to write blog posts about the work as it
         happened. It did, for a while. Then a stretch of work shipped with none, and I asked
         again. Then again.
         The rule now starts the post when the branch is pushed, because the details that
         make a post true are the first to go. Writing them down has corrected a number I was
         given and found a live bug. Publishing them is another story.
Tags:    Writing, AI Agents, Workflow, Documentation, Engineering Judgment, WitUS
PUBLISH ONLY AFTER: #175 my-email-went-out-in-36-map-lookups, #107 the-post-found-the-bug (with its series #71 to #74), and #153 where-the-django-secret-key-goes are live (this post links all three).
-->

# I Asked for a Post About Every Piece of Work. I Had to Ask Again, Twice.

On the morning of September 2, 2026, in the middle of rolling out one sign-in across my apps, I typed a short request to Claude: "please remember to write blog posts for bam-landing-page about this process." That repo is this site.

It was a standing request, and it was saved that way, in a note the assistant's memory points to at the start of every session. The note says shipping the code is not the whole job. When a piece of work produces a real lesson (a near-miss, a wrong assumption caught, a failure mode worth naming), capture it while the evidence is still in context: the exact command output, the source file and line, the specific wrong belief. In the note's words, "Those details are what decay first and what make the posts good."

That afternoon I asked about a post that had not been written yet. Later the same day I asked for something harder: a post about the assistant's own mistakes, in two versions. One written the usual way. One written as a report to me, explaining what it did, why, and how it corrected it, because it works for me like an apprentice and I am responsible for its work.

## The first lapse

In October a stretch of work shipped with no posts at all. The spend plan for an expiring $250 cloud credit. A Learn.WitUS build that ran out of memory. Version two of a cleanup job for preview databases. A set of new courses for broadcast crew.

On the evening of October 26 I asked: "have you been writing blog posts about our work and the credits? if not, please do."

Three drafts were written that night. They were written from what was left in the record, weeks later, not from what was on the screen when it happened.

The note got a new line after that: at the end of any day that produced a lesson, draft the post before closing the session, or at least drop a note with the exact numbers and log lines.

## The second lapse

On November 2, after a full day of changes across several apps, I wrote one line: "remember to write blog posts for these changes."

The note had been there the whole time, with its new line, one line away in every session. It still lapsed, and I think I know why. The end of a long session is the worst place to put anything. It is where context runs out, where a usage limit cuts the session off, and where the last task is whatever the person in charge is asking for right then.

## The rule now

So the trigger moved from a time to an event. When a helper's branch is pushed, its post gets started, or at least queued, in the same session. One writing helper handles a batch of posts, numbered from the blog ledger, the one file that lists every post, live and waiting. If a session ends before the post is drafted, the facts go into a note in the blog repo's `plans/` folder, with the exact numbers and log lines, so the next session has evidence instead of a vague prompt.

The ledger has its own rule: every new draft gets a row in the same session it is written, so nothing gets written twice and nothing gets lost.

## What writing it down has caught

I don't ask for these posts because I like writing. I ask because writing a post that has to survive a reader forces a check that nothing else forces. Three times now, writing it down kept something I would otherwise have lost.

**It corrected a number I had been given.** On November 1 a helper reported that it had put my email address in a map lookup, and the summary I got said it happened once. I asked for a post. Writing it meant searching the session transcripts, and the transcripts showed 36 lookups by three helpers. "Once" was the summary's word, not the record's. That is [My Email Address Went Out in 36 Map Lookups](/blog/my-email-went-out-in-36-map-lookups).

**It found a live bug.** An agent was checking the examples for a post about merge conflicts in my education-standards data. It opened the Georgia file and found a conflict that was on no list: two entries under the same heading on a published page, each naming as a gap what the other named as covered. Run against that file, the type checker, twelve lint guards and 984 tests all pass. That is [Two Rejections, One Heading, and the Five Codes Neither One Named](/blog/the-post-found-the-bug).

**It kept the confusion.** When I set up a secret key for a Django app, I sat with a random string and no idea what to do with it. I wrote at the time that the person who can describe that gap honestly "exists for about one afternoon." The second time, I would have called the task clear, because for me it would be. That is [I Made a Django Secret Key and Did Not Know Where to Put It](/blog/where-the-django-secret-key-goes).

Nobody was hunting in any of the three. Each one happened because a post needed its facts right, and it happened while the evidence was still close.

## The part the rule doesn't fix

Capturing the work is fixed. Publishing it is not.

The blog ledger exists because on October 14 there were 27 live posts and 100 finished drafts, 38 of them with no publish task and 34 that no longer passed the blog's own checks. On November 3 I said it plainly: "none of the posts are published." A release calendar went in, one post a day, starting November 4.

When the ledger was last checked against the live feed, on December 3, 30 posts were live, the newest from August 11, and none of the waiting drafts had gone up. The ledger now lists more than 170 waiting drafts. The three posts linked above sat in that queue for weeks.

So I am the bottleneck now, not the assistant. The fix I need there is the same shape as the one above: a post that goes live when a trigger fires, not when I remember. That trigger does not exist yet.

## If you build with AI agents and want to write about it

- **Tie the writing to an event, not a time.** "Before the session closes" loses to everything else that is due before the session closes. "When the branch is pushed" happens once, at the right moment.
- **Capture the evidence, not the story.** The command output, the file and line, the wrong belief. You can write the story later. You can't get the evidence back.
- **Let the post check the work.** A post with numbers in it makes someone count. Counting is where my 36 came from.
- **Count what is waiting.** A rule that produces drafts needs a matching rule that ships them, or the drafts just pile up.
