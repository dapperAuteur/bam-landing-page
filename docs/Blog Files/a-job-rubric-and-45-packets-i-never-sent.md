<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Wrote the Job Rubric Before the Search. The Gate That Mattered Was 30 Days.
Slug:    a-job-rubric-and-45-packets-i-never-sent
Excerpt: Before an AI helper searched a single job board, I had it write a rubric: pass or
         fail gates, ten weighted criteria, and a rule that every fit claim traces to my
         verified record. It produced 44 application packets in one day. Eleven weeks later
         I archived 45 packets, none of them sent. What the rubric got right, and the gate
         that ran out first.
Tags:    Career, Job Search, Rubrics, AI Agents, Verification, Developer Relations
PUBLISH ONLY AFTER: BAM decides the job search can be written about publicly.
-->

# I Wrote the Job Rubric Before the Search. The Gate That Mattered Was 30 Days.

By September I had been looking for a role in developer relations or something close to it for a while. My own target date, September 1, had passed with no offer.

I did not start with a job board. I asked my AI assistant to write a scoring rubric first, and to run no search until I approved it. I approved it on September 14, 2026.

An AI helper can find fifty plausible jobs in an afternoon. If there is no fixed standard written down before the search, each one gets judged by how good the posting sounds, and "sounds good" drifts toward yes. A rubric written before the search can't be bent to fit the results.

## The gates

The rubric starts with eight pass or fail gates. Fail one and the job is out, whatever else it offers.

- **Location.** Fully remote in the U.S., or based in a named list of cities. The list exists so my contract sports-broadcast crew work, acting and set work stay reachable.
- **Role family.** Developer advocate, developer relations or developer experience engineer, developer educator, technical content, community, enablement, and solutions or customer engineering. Forward-deployed and AI engineer roles are out. That was my call on approval day.
- **Degree.** A hard "computer science degree required," with no "or equivalent experience," fails. I don't have a computer science degree, so there is no point pretending otherwise.
- **Experience bar.** A job fails only if it hard-requires 7 or more years in developer relations or customer-facing technical work with no flexible wording. Three to six years is a scoring penalty, not a gate. My formal developer relations job lasted three months, in 2020. The case for me is community work and the apps I build, and a screen has to leave room to make it.
- **Compensation.** The draft made pay a gate. I removed it the day I approved the rubric. Pay counts only in the score.
- **Freshness.** Posted or reposted within 30 days, and still open when fetched. Every entry records its fetch date.
- **Legitimacy.** A link to the company's own careers page or its applicant tracking system. A listing that only exists on an aggregator is out.
- **Eligibility.** U.S. work authorization, no security clearance.

So seven gates decide. The eighth stays in the file as a record that I changed my mind.

## The score

A job that clears the gates is scored on ten criteria, 0 to 3 each, with weights of 3, 3, 2, 2, 2, 2, 1, 1, 1 and 1. The weights add to 18, so the top score is 54.

The two heaviest are technical stack match (have I shipped every core thing the posting asks for) and role shape (does the job combine building, writing, teaching and community). Then come the experience bar, pay, location and schedule, and domain (AI agents, devtools, or one of my own product domains). The one-point criteria are the public-audience bar, on-camera work, company stability, and whether I could apply this week with materials already on file.

Schedule has a modifier. Minus one if the job requires regular weekend work, because weekends are when I work events. Plus one if conference or customer travel is part of the role.

The tiers: 42 and up is Tier A, apply this week. 33 to 41 is Tier B, apply after the gap named in the entry is closed. 24 to 32 is Tier C, a stretch that gets one line. Below 24 is left out. One sentence in the rubric does more work than the arithmetic: "Ties and judgment calls are explained in the entry, never hidden in the number."

## The rule under the rubric

Every "why it fits" sentence has to trace to my verified record, a versioned file of facts about me, each one checked. A fact that is not in it gets a `[PENDING: what is needed]` marker instead of a claim. Roles don't get upgraded: crew is not producer, and non-union acting is non-union.

The record is strict about numbers too, because they move. An older resume of mine said "2,085 test cases across 252 files." The record didn't carry that number, so it was flagged. A recount from the code on September 21 found 4,204 declared cases in 464 files across 26 repositories. The record's current count is 8,413 across 24 repositories, counted December 6. Each count carries its date for that reason.

The packets themselves are built, not written. Every resume bullet comes from one library file, and to change a claim you change it there once and rebuild. The build checks everything that could be sent and flags dash characters, exclamation points, a list of banned words, and any placeholder still in the text. Its message for that last one is "PLACEHOLDER still present, do not send." It is a warning, not a stop. The files still get built. And every cover letter names its own gap. That is on purpose. The index tells me not to delete the gap paragraph to make a letter sound stronger.

## What the search found

Five searches ran in parallel on September 14. My usage limit cut the session short, some searches died with it, and the media and sports search had to be launched three times. The packet was done September 15.

Two of its conclusions were wrong. The search had written off two jobs from my own list, one as pulled and one as unverifiable. I had printed copies of both. The "pulled" one was live on the company's own application page and simply missing from that system's public job feed, and the same feed left out another live role. The packet now says it plainly: "A missing posting in a board feed is not evidence that the posting is closed."

On September 21, the assistant built 44 packets: 26 Tier A and 18 Tier B, each with a resume, a cover letter, notes and two PDFs. A liveness sweep ran the same day. Four postings had already closed in the week since scoring: one page returned a 404, one was gone from search, one could not be found, and one had a deadline of September 18. Another posting had passed the 30-day gate when it was scored and was 34 days old the day its packet was built.

## Then nothing was sent

By December there were 46 packets. One Tier A packet was added on December 1. One more was for a job that fails my own gates and that I wanted anyway; its notes say which gates it fails.

On December 7, I archived 45 of them. None was applied to. The postings were two to three months old, and most had closed or changed. One packet stays live.

The rubric did what it was built to do. It checked freshness at scoring time, and every packet's notes said to open the link first. But nothing put a date on the packet itself, and sending was my step. A 30-day gate on a posting is also a 30-day clock on every packet built from it, and the clock does not care how good the packet is.

Archiving cost almost nothing. The archived specs can come back: confirm the posting is live, set a new fetch date, move the entry back, rebuild. A revived packet rebuilds from the current bullet library, not the September wording.

## What I would tell someone running a job search with an AI helper

- **Write the gates before the search.** The helper will find plenty. Your job is deciding in advance what "no" looks like.
- **Put freshness at the send step too.** A gate checked once at scoring is a fact about that day.
- **Build only what you will send this week.** Twenty-six "apply this week" packets in one day was a sign the build had outrun me.
- **Keep the claims in one place.** One fact file and one bullet library meant a corrected count reached every resume with a rebuild. The letters are written per job, so they still needed a pass by hand.
- **Make every letter name its gap.** The rubric scores me. The gap paragraph is where I score myself, and it is the paragraph I would least want an AI to soften.
