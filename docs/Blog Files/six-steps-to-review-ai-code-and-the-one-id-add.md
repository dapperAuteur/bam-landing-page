<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   Six Steps to Review AI Code, and the One I'd Add
Slug:    six-steps-to-review-ai-code-and-the-one-id-add
Excerpt: A Google Cloud Tech video lays out six ways to review a pull request an AI wrote. I held
         my own practice up against it. Most of my checking is done by machines, much of it after
         the merge. The step I would add asks where every fact in the change came from.
Tags:    Code Review, AI Agents, Testing, Sources, Engineering Judgment, Learning in Public
authorship: "human-written-ai-drafted"
synopsisPlaceholder: "BAM writes this before publishing."
PUBLISH ONLY AFTER: BAM has read it (no feature gate). Re-read on the day: whether any repo has added an automated reviewer or a CI workflow (the post says bam-landing-page has none and that witus, witus-learn, invest-witus and bam-landing-page run no automated review, checked 2026-12-13), and whether the status report's size and testing flags (witus plan 44, section 3) are live; if so, change "will flag" to "flags". Links live post #30 (`what-my-tests-do-not-cover`), so no order gate.
-->

# Six Steps to Review AI Code, and the One I'd Add

On December 12, Google Cloud Tech posted a nine-minute video called "How to review AI-generated code (6-Step Guide)" (Google Cloud Tech, 2026). Its description opens with the problem: "Reviewing a 200,000-line AI pull request line by line does not scale." A pull request is a proposed change to a codebase, waiting for someone to approve it and merge it in.

AI agents write most of the code in my apps, so I watched it with my own practice in mind. Here are its steps, what I do instead, and the step I would add.

## The video's six steps

Before any steps, the video asks whether a pull request that big should exist at all. Its description is plain about it: "Keeping pull requests small is still the first rule, even with AI coding loops." The steps are for when a big one cannot be avoided.

1. **One-shot automated review.** An AI reads the change once and leaves comments. A start, not enough.
2. **Interactive review.** Ask the agent for a one-sentence summary of each file, then ask it questions about the parts that matter.
3. **Review the tests.** Generate a `TESTING.md` file that maps the unit, integration and end-to-end tests and says how to run them.
4. **A walkthrough you can see.** Turn the change into an interactive map of the code's layers, and a video walking through it.
5. **Automated visual checks.** AI critics look at screenshots at different screen sizes and catch things like overlapping buttons.
6. **An audio review.** Turn the change into something you can listen to, like a podcast, on a commute.

It ends with one more lesson: match the end-to-end tests to the kind of project. Browser tests for a website, a terminal session for a command-line tool, and tests of the data's shape for a data app.

## What I do, step by step

**Size.** My rule is one concern per branch, and I bundle the small branches into one before I merge, so each change stays easy to read and to undo. But my bundles can get big. My new status report (plan 44 in my main repository) will flag any branch over 1,500 lines with the video's first question: should this be several merges?

**Automated comments.** I checked the workflows in four of my repositories. None runs an automated reviewer. This blog's own repository has no CI workflow at all.

**Interactive review.** I do something like this, in reverse. Claude writes a merge task for every branch that says what is in it and how it was checked, and I ask my questions about that before I merge.

**The tests.** Before a bundle is pushed, the type check, the linter and the build must pass. I do not keep a `TESTING.md` in each repository, but every merge task says how the branch was tested, and the status report will flag a merge item that does not.

**Visual and audio review.** I have neither. Two of my repositories run browser tests against each preview deployment, and my main site runs a short smoke test against production, including a check that the "Sign in" button is in the header. It once went missing for months. An audio edition of my status report is on the list for the drive to a broadcast.

**Matching tests to the project.** In August I counted 2,085 tests across 22 repositories, and only one repository ran its tests on a pull request. I wrote about it in [2,085 Tests, and None of Them Opens the Front Door](/blog/what-my-tests-do-not-cover). The tier that was missing was the one the video ends on.

## Where most of my checking happens

Most of my checking is done by machines, and the part I lean on hardest runs after the merge:

- **"Merged" is not done until the deploy is green.** On October 31 a check found two production deploys of a critical security patch that had failed about 24 hours earlier, while their tasks said "merged." Now a task whose last step is a merge stays open until the newest production deploy succeeds.
- **A delivery dashboard with an alarm.** My admin site tracks how often each app ships, how often a deploy fails and how fast it recovers. If a production deploy stays broken for more than an hour, I get one email.
- **Checks on the writing.** My course platform's lint fails on an em dash, on phrases that mark AI writing, on any AI tool cited as a source, and on a quiz whose right answer gives itself away by being the longest.
- **Rules the code enforces.** A CI check fails when two of my app registries disagree.

## The one I'd add: provenance review

Every step in the video asks some form of the same question: does the code work? None of them asks where the facts in the change came from.

That gap is real for me. My course platform is mostly words, and words are just strings to a test. In November a script checked 10,189 citations across 323 courses. Of the 6,107 it could check, 4,257 matched the page they pointed to: 70 percent. 317 were dead links. Every test was green the whole time.

It happens before the writing, too. Before one of my course series was built in October, the research helpers found facts in its brief, including two game-day steps, that came from an AI chat and from no source at all. A code review would have passed them. They were just text in a file.

And it happens with plain values. A check in one of my apps compared a school's domain setting to a hardcoded server address that had been assumed, not read. It would have told a school owner that a working setup was wrong.

So for any change that adds words or values a reader will trust, I would add a seventh review step with four questions:

1. **For each new fact, which page was read, and when?**
2. **Was the source found with an AI search?** Then it says so.
3. **Did any fact come only from an AI's answer?** Then it is unverified, and it does not ship as a fact.
4. **Is any value owned by another system,** like a domain setting or another app's address, read from that system or guessed?

My course rubric already asks the first three before a lesson is written. Code review never does.

## What's next

The next step is to put those four questions in the merge task for any branch that changes what a reader is told: help pages, course text, numbers on a page, and defaults copied from another system. The video's first rule stays too. Small changes are easier to check, by a person or by a machine.

## References

Google Cloud Tech. (2026, December 12). *How to review AI-generated code (6-Step Guide)* [Video]. YouTube. https://www.youtube.com/watch?v=otF2zoef_b4
