<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   The Badge Said 21+. The Gate Asked for 18.
Slug:    the-badge-said-21-the-gate-asked-for-18
Excerpt: Better Vice Club's series page labeled every age-gated course "21+". The gate in front of
         them asked visitors to confirm they were 18. A research agent writing a course brief found the
         gap before any learner could reach the course it mattered for. Now each course sets its own
         minimum age, 18 or 21, and the badge reads the same value the gate checks.
Tags:    Learn.WitUS, Better Vice Club, Product Design, Web Development, AI Agents, Learning in Public
authorship: "human-written-ai-drafted"
synopsisPlaceholder: "BAM writes this before publishing."
PUBLISH ONLY AFTER: this branch is merged and BAM has written the synopsis; the fix is live (witus-learn main 751ac316, migration 0089, 2026-12-14). Re-read on the day: the counts (one course at 21, 14 at 18, all on Better Vice Club) were read from production on 2026-12-14; recount if a Taster has been added.
-->

# The Badge Said 21+. The Gate Asked for 18.

Better Vice Club is a school on Learn.WitUS, a cited, audio-first history of the world's vices, from coffee to khat. Some of its courses sit behind an age gate. The series page marks each of those with a small amber badge, and the badge said "21+".

The gate itself said something else: "By entering you confirm you are 18 or older," and a button reading "I am 18 or older, enter".

## How it turned up

On December 14 I had research agents writing briefs for new Taster courses, the ones that teach you to taste like a sommelier. The agent working on a cannabis Taster was checking what age the course would sit behind, so it read the gate's code instead of the badge. It reported three things.

- There was one gate in the app, and it always asked for 18.
- The series page printed "21+" on every gated course, whatever the gate asked.
- Agreeing once set one cookie for the whole school, so anyone who clicked through the gate on one course could open every gated course.

That mattered most for the Wine Taster, which has a learner buy wine and taste it. That course is still held for its rebuild and has not been vetted, so its lessons were closed to learners. The gap was found before it could matter.

## The choice

Claude gave me three options: a minimum age per course; raise every gate to 21, which would shut 18-to-20-year-olds out of the history episodes too; or change the badge to "18+" and let the alcohol courses gate at 18. I chose a minimum age per course.

## What changed

- **Each gated course has a minimum age, 18 or 21.** The database refuses any other value.
- **The gate says the course's age** in its heading, its text and its button.
- **The cookie records the highest age a visitor has confirmed.** Someone who confirmed 18 is asked again by a 21 course. Confirming 21 covers both. A cookie set before the change still counts as 18, and confirming 18 later never lowers a 21.
- **The badge reads the same value the gate checks.** The history episodes in Seasons 2 and 3 now show "18+", which is what their gate has always asked.
- **A teacher can set it** under the age gate in course settings, and a seed file can set it for a course written in the repository.

After the merge I checked production. One course asks for 21, the Wine Taster. Fourteen ask for 18, all of them Better Vice Club episodes.

## Three things worth stealing

- **Make the label and the check read the same value.** The badge and the gate each had their own hard-coded number, so nothing kept them in step.
- **Store what was confirmed, not just that something was.** A cookie holding "yes" cannot tell an 18 from a 21. One holding the age can.
- **Let your agents read the code around the work.** The agent was writing a course brief, not reviewing the app. It found this because it checked what the course would actually sit behind.
