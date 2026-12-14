<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   One Seed Command, and a Seed That Never Deletes a Lesson
Slug:    one-seed-command-that-never-deletes-a-lesson
Excerpt: My learning platform's courses are files, and a seed script copies each one into the database.
         By December there were 17 seed scripts and no quick way to tell which one owned a course or
         whether production matched its file. Now one command answers both, a seed reads production back
         after it writes, and a lesson cut from its file is hidden instead of deleted.
Tags:    Learn.WitUS, DevOps, Databases, CI/CD, AI Agents, Learning in Public
authorship: "human-written-ai-drafted"
synopsisPlaceholder: "BAM writes this before publishing."
PUBLISH ONLY AFTER: this branch is merged and BAM has written the synopsis; everything described is live on Learn.WitUS (main 9fb16bb8, 92f0d4b1 and bfe4bae2, all on 2026-12-14). Re-read on the day: if the seed catalog has changed, recount the 17 seeders, the 11 that write courses and the 5 that run on merge (`scripts/lib/seed-catalog.ts`).
-->

# One Seed Command, and a Seed That Never Deletes a Lesson

Every course on Learn.WitUS starts as a file in the repository. A seed script reads the file and writes the course, its lessons, its quizzes and its sources into the database. That keeps a course reviewable like code: a change to a lesson is a diff I can read.

By December there were 17 seed scripts, 11 of them writing courses, each with its own command for my laptop and another for production. On December 13 I asked Claude: "how can we cleanup the seed commands and make it simpler?"

## What was hard

Three questions kept costing me time.

- **Which seed owns this course?** The answer lived in whichever script happened to import the course file.
- **Does production match the file?** The only way to know was to run the seed and watch what it printed.
- **What happens to a lesson I cut?** The seed deleted it. A deleted lesson takes every learner's progress on it with it.

## One command

There is now one command, `pnpm seed`, and four things it does.

- `pnpm seed list` names the seed that owns each course.
- `pnpm seed status --prod` compares every course file with production inside a read-only transaction, so checking can never change anything.
- `pnpm seed <course> --prod` finds the seed that owns the course, refuses to run anywhere but the `main` branch, runs it, and then reads production back to say whether the course landed.
- `pnpm seed behind --prod` runs every hand-run seed that has a course behind its file.

And no seed deletes a lesson anymore. A lesson cut from its file is unpublished, so it leaves the course but the progress recorded on it stays.

The first status check found five courses behind their files, which were then seeded, and five published lessons that no file contained anymore. I asked for those five to be archived. They were unpublished, which keeps any progress on them.

## Seeds that run themselves

The main catalog already seeded itself when I merged to `main`. The next step was to let more seeds do the same, but only seeds that need nothing outside git, because the workflow that runs them has only the repository.

Six of the course seeds read files that are not in git, such as spreadsheets of episode text or private study copies. Besides the main catalog, four read only tracked files. Claude wrote a small walker that follows each seed's imports and reports any file git does not track. A test now fails if a seed marked as automatic reads anything outside git, or if a hand-run seed's note about the files it needs stops matching what the walker finds. The first run caught one: the Languages seed was reading files from a local folder, and its catalog entry did not say so.

Five seeds now run on every merge: the main catalog, the WELL courses, the Neuromatch courses, the LangChain courses and the BVC Taster courses. The first automatic run of the new ones was green. WELL, Neuromatch and LangChain changed nothing, and the LangChain seed recorded its 95 lessons as a baseline for next time.

## Three things worth stealing

- **Make the tool answer "who owns this?"** If finding the right script takes a search, the command should do the search.
- **Read it back after you write it.** A script that finished without an error has not told you the data landed. A second, read-only look at production has.
- **Never delete what a learner may have touched.** Hide it. A lesson can come back; a learner's progress cannot.
