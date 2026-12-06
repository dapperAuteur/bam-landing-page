<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   A Badge Needs Rules Before It Needs a Table
Slug:    a-badge-needs-rules-before-it-needs-a-table
Excerpt: I asked for a badge for finishing a set of courses. Two months later half my note was out of date,
         and the cheapest answer was one line in a file I already had. I chose the expensive answer anyway:
         a stored certificate with a public page. The six rules I wrote before the table, and the test my
         machines have never run.
Tags:    Learn.WitUS, Credentials, Multi-Tenancy, Data Modeling, Testing, WitUS
PUBLISH ONLY AFTER: witus-learn task 436 is merged, migration 0087 has run (task 437), the Production deploy is green, and one path certificate page has been opened on its own school and answered 404 on another school's domain.
-->

# A Badge Needs Rules Before It Needs a Table

Learn.WitUS (learn.witus.online) is the course platform in my WitUS apps. It has a three-course series called From Fiber to Fabric: Making String, Knot-Tying and Crocheting.

In October I left myself this note:

> create a badge for those that complete both paths

I came back to it in December. By then the note was wrong in three ways, and that changed what the right build was.

## The note was two months old

**"Both paths" no longer meant two things.** When I wrote it, Knot-Tying stood alone and the fiber courses were a series. Two days later I moved Knot-Tying into the series as its second course. A comment in the seed script still said it "stays separate". The comment was stale and so was my note.

**Badges already existed.** The dashboard computes seven of them from progress: a first lesson, three streaks, a finished course and so on. They only render when a school sets gamification to "full". My own school is on "light", so I had never seen one.

**The rule I wanted already existed too.** A file called `specializations.ts` holds named sets of courses. Finish every course in a set and the dashboard says you earned it. Nothing is stored. It is worked out from course completions each time the page loads.

So before any code, the job was to read what was there. I asked for three options and got them side by side.

## Three options, three prices

**A. One more entry in the rule file**, with an optional emoji. No table, no migration. About half a day.

**B. A badge on a learning path**, set by a school's admin in an editor. A migration for a few columns. Two to three days. Its hazard: the list is editable, so adding a course to a path later takes the badge away from everyone who had it.

**C. A stored certificate**, with a token, a public page and one email. A new table and a backfill. Four to six days. Its hazard: a second credential system that will one day disagree with the first.

The recommendation was A. I chose C built on A, because I wanted the page a learner can share.

That choice has a cost that is easy to skip past. A computed credential needs no policy. It is true or false right now and that is all. A stored one can be wrong tomorrow, so it needs rules.

## Six rules, written before the table

These sit at the top of the file, above the code:

1. **A certificate records the day it was earned.** It is not withdrawn when a course in it is later unpublished, archived or cut from the set. The page keeps the course titles as they stood.
2. **It is deleted with the account, and with the school.** Nothing else deletes it. There is no revoke button. A wrong award is a bug to fix, not a button to press.
3. **A set is never edited after someone earns it.** A larger version is a new set with its own certificate. The old one stands.
4. **A child's managed profile earns it under the child's account.** The email goes to the adult who is signed in, because the child's address is a placeholder.
5. **A set with a badge follows the school's gamification setting.** On "off" it is neither shown nor made.
6. **One email, on the day.** A backfill mints without email. Nothing lists certificates as a feed.

Rule 1 is why the course list is a snapshot in a JSON column and not a join. Rule 3 is why the rule file carries a comment telling the next person to add a set, not edit one.

## How I kept it to one system

The hazard of option C was two answers to the question "did this learner finish these courses?" I kept one.

The rule file is still the only place a set is defined. "Earned" is still computed from course completions. The new table stores one thing: the event of earning. Who, which set, when, the course list that day, and a token.

Then I made the app and the backfill script run the same function. The dashboard, the completion route and the script all call one module that takes a database handle. A script cannot import the app's server-only code, so the shared part had to live somewhere both can reach.

## The tenant boundary

Learn.WitUS is multi-tenant. Each school is its own domain and must never show another school's data.

A course completion has no tenant column. It reaches its school through the course. A set has no course row, only a list of slugs, so the certificate carries its tenant in a column of its own. The public page looks a token up together with the school resolved from the request host. A token from another school answers 404, not a redirect, because a redirect says the thing exists.

## A late migration must not break a finished course

The route that records a course completion now also mints the certificate. That is a second write in a route that used to do one thing.

If the new table is missing, because the deploy landed before the migration, that second write fails. So it is wrapped: the completion is recorded and its email sent first, and a failed mint is logged and retried the next time the learner finishes anything. The dashboard reads certificates the same way. A failed read costs the link, not the page.

## The gamification setting

| School setting | A set with a badge | A set without one |
|---|---|---|
| Off | Not shown, no certificate made | Shown, with its certificate |
| Light (the default) | Shown, emoji on its row | Shown, with its certificate |
| Full | The same, and the emoji joins the Badges row | Shown, with its certificate |

The function that reads sets takes the setting as a required argument. I did not want a page to be able to forget it.

## The backfill is a workflow, not a chore

Learners who finished all three courses before the table existed need a certificate too. A script mints them, with no email.

I have a rule that no step after a deploy is run by hand. So the script has a workflow that runs when the rule file changes. That has a second use I did not plan: the day I add a new set, everyone who already finished its courses gets the certificate from the same merge.

## What has not been checked

There are two test files. One runs everywhere: 28 tests on the pure rules, the table's columns, the page and the workflow. The other inserts a certificate for one school and checks that a second school cannot verify or list it.

That second file needs a database. My laptop has no database URL, and neither does CI, on purpose. So it skipped in both places. The tenant boundary on the real queries has been type-checked and read. It has not been run.

The merge task says so. Its last steps are to open a certificate on its own school, then try the same address on another school's domain and expect a 404.

## Where it stands

This is Learn.WitUS task 436: one bundle branch, one migration. 2,429 tests pass, the type check passes, and lint passes every check except one known finding in a local file that is not in the repository. It waits to merge.

## What this cost

**To build:** not priced on its own. It was built in the coordinating session, which I don't price per task. The estimate for this option was four to six days of work; the session did it in an afternoon, alongside other work.

## What I'd carry

- **Read the old note against the code before building from it.** Three of its facts had expired.
- **A stored award needs written rules.** What happens when a course is archived, who can delete it, whether it can be revoked. Decide once, in the file.
- **Store the event, compute the state.** One rule file, one record of the earning.
- **Say which tests have never run.** A skipped test is not a passing test.
