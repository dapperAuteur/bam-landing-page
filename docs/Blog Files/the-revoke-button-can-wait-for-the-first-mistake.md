<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   The Revoke Button Can Wait for the First Mistake
Slug:    the-revoke-button-can-wait-for-the-first-mistake
Excerpt: Two days after path certificates went live on Learn.WitUS, four things were left. I built the cheap
         version of each. The one I nearly got wrong: deleting a wrong certificate does not remove it, because
         the app makes it again from the course completions behind it.
Tags:    Learn.WitUS, Credentials, Operations, Runbooks, WitUS
PUBLISH ONLY AFTER: witus-learn task 448 (the bundle that replaced task 446) is merged, the Production deploy of main is green, and the 🧶 line shows on learn.witus.online/series/from-fiber-to-fabric. Publish after #211 (a-badge-needs-rules-before-it-needs-a-table), which it follows.
-->

# The Revoke Button Can Wait for the First Mistake

Learn.WitUS (learn.witus.online) is the course platform in my WitUS apps. On December 7 it started storing a **path certificate** when a learner finishes every course of a named set. The first set is From Fiber to Fabric: Making String, Knot-Tying and Crocheting, with a 🧶 badge.

The day after, I checked what shipped against what I had asked for. Four things were left. For each one I asked for three ideas and a recommendation, and then I said "build the recommendations for all four." Each recommendation was the cheap one. Here is what cheap looked like, and the one place cheap nearly meant wrong.

## 1. Tell learners before they finish

A learner heard about the badge in one place: a line on each of the three course pages. The series page, where someone decides whether to take the series at all, said nothing.

Now the series page carries the same line. It reads from the same query as the course page, so it shows only when every course of the set is published and public on that school, and never on a school that has gamification turned off.

The second place is the email the learner already gets when they finish a course. It now adds a line:

> 🧶 1 of 3 courses toward the Fiber to Fabric badge (From Fiber to Fabric). Next: Knot-Tying

with a link to the next course they have not finished. Two details matter. On the last course of the set the line is left out, because the path certificate email arrives the same day and says it better. And the lookup sits in its own error handler: if it fails, the certificate email goes out without the line. A nice extra must never cost the thing it is attached to.

I did not add a new message. This platform has a written rule against anything that collects messages, so the progress line rides on an email that was already going out.

## 2. The fix for a wrong certificate is a page, not a button

There is no revoke button. That was a decision, written into the rules before the table existed: a wrong award is a bug to fix, not a button to press. The recommendation was to leave it that way for now and write down the fix by hand, then build a proper withdraw command when the first real mistake shows up.

My first draft of that runbook said: find the row by its token, delete it. Then I read how a certificate gets made.

A path certificate is minted from course completions. The route that records a completion also checks every set, on every call, and mints whatever is earned and missing. So if I delete a certificate and leave the completions alone, the next time that learner finishes any course in that school, the certificate comes back, and the email goes out again. The backfill script would bring it back too, silently, the next time a change to the set rules is merged.

So the runbook starts with the cause, not the row. A completion that should not exist (a test account, a progress bug) is removed first. A learner who simply wants the certificate gone is a different case: their completions are real, so deleting the certificate alone does not last, and I decide what does. Only then come the steps:

1. Preview the certificate and the completions behind it.
2. Save the row as one JSON value with `row_to_json`, pasted into the task file.
3. Delete it, expecting exactly one row back.
4. If that was a mistake, put it back with `json_populate_record` from the saved JSON.

The dashboard still computes "earned" from completions, so it doubles as the check: if the set still shows as earned after the fix, the cause was not fixed.

## 3. A new set is a paste

Sets live in code, in one rule file. The recommendation was to keep them there and make adding one quick. `pnpm set:draft <series-slug>` reads the list of registered courses (not the database, so it runs on a fresh clone), puts the courses in series order, and prints a definition to paste. It also prints what to settle first: pick the emoji, rewrite the description, and look out for a private course, a series that forks into parallel tracks, or a slug already taken.

The first time I ran it, on From Fiber to Fabric, it told me that set already exists and covers exactly these courses. That is the answer I wanted from it.

## 4. Grow a set without taking a badge away

The fiber path has two more courses coming: Braiding Hair and Yarn, which is briefed but not built, and Raising Animals for Yarn, which sits in another series. The rule file says a set is never edited after someone earns it, because adding a fourth course to 🧶 would take the badge from everyone who earned it with three.

So the five-course path becomes a second set, Fleece to Fabric, with 🐑. It gets registered when the last of the five is live. That reminder lives on the platform's launch to-do list, which already shows chores that wait for a course to go live.

One wrinkle: the to-do list's tests refuse a course nobody has registered yet, so the reminder names four courses, and the Braiding brief now says to add the fifth when it is built.

## Three things worth stealing

1. **Before you write "delete the row", read what writes the row.** Anything rebuilt from other data comes back unless you fix what it is built from.
2. **Put the progress line on a message you already send.** No new channel, and if the extra part fails, the message still goes.
3. **Make a reminder for work that waits on something else, and put it where that something will show up.** A note in a plan is easy to lose; a line on the launch list is read when the course goes live.
