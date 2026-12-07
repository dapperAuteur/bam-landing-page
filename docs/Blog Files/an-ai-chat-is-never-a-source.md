<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   An AI Chat Is Never a Source
Slug:    an-ai-chat-is-never-a-source
Excerpt: Everything I publish that teaches or persuades carries APA 7 citations and a References
         list. In November I added one sentence to that rule: an AI tool is never the source.
         Two game-day steps in a course brief had come from an AI chat and from nowhere else.
         What the rule says, the lint check that enforces it, and the two citations it still
         catches today.
Tags:    Citations, APA 7, Curriculum, AI Agents, Verification, Learn.WitUS, WitUS
-->

# An AI Chat Is Never a Source

I build courses, proposals and posts with AI agents doing most of the typing. That makes one question more important than it used to be: where did this fact come from?

My answer is a house rule with two parts. The first part is old. The second part came from a course brief that was wrong in a way nobody would have noticed.

## Part one: APA 7 for anything an outsider will judge

On May 8, 2026, I wrote the citation rule into the ecosystem rules my agents read before every job. All curriculum (course materials, lesson plans, teacher packets), all professional writing (white papers, partnership briefs) and all business writing (proposals, grant applications, sponsor pitches) uses APA 7 in-line citations, with a `## References` section at the end of each file.

The rule came from my BetterViceClub curriculum. Part of its audience is teachers, and the rule's own text says why that matters: teachers "will only adopt material that meets their professional standards." Grant readers are the same. Foundations and sponsors judge writing partly on its rigor. Loose attribution costs both classrooms and dollars.

The rule also says what it does not cover. Code comments, READMEs, engineering notes, task files, chat transcripts. If no outside reader will judge it for rigor, it does not need APA.

## The brief and its two unsourced steps

On October 25 I started a course idea about the sideline jobs at a football game that need no medical training: the people who run the replay and injury-video systems for the medical staff. The seed was a set of screenshots of a conversation I had with an AI chat about those jobs, plus my question: is there enough public information to build a course?

There was. The brief for the course, CREW-07 "The Sideline's Other Crew," laid out a game day hour by hour, and two of its steps were "synchronizing the medical monitors" and "tagging plays at the spotters' direction."

Both read like something a technician would say.

On October 26 three research agents each wrote one file of sourced findings before anything was built. The one covering jobs and hiring checked the steps against the NFL's injury video review (IVR) operator posting and others, and wrote this:

> "Neither phrase, nor anything describing those steps, appears in the IVR posting or any other posting read today."

Its advice was to cut both phrases from the timeline until a primary source supports them. The brief was corrected the same day. Its note now reads that the two steps "came from the AI conversation; no posting supports them." The same brief marks a vendor's hiring counts and a "20 major sports" line as "UNVERIFIED (AI conversation only); do not teach."

The course was built that day, 22 lessons. One step, synchronizing the medical monitors, had no source and stayed out. The other turned out to be real: the NFL's own page on its athletic trainer spotters describes the spotter telling the technician to tag the video. The chat had not invented it, but it had not sourced it either, and until the research found the NFL page nobody could tell the difference. If the agents had not been told to check the brief against sources and tag each fact by how well it was supported, an unsourced duty would be in a careers course, taught to students as the job.

## Part two: an AI tool is never the source

On November 9 I said it plainly: "no AI sources in courses." The paragraph went into the citation rule that night:

> "An AI tool or its output is never cited as a source, in any curriculum, professional, or business writing"

No "(ChatGPT, 2026)." No "according to Claude." No reference entry whose author or link is a chatbot or a chat transcript. Every fact traces to a fetched, human-authored source: a primary document, a book, an article, a dataset, an official page. AI may help research, outline and draft. It is never the authority named.

Two exceptions keep the rule honest. A document about an AI tool may name it, and my AI courses do on every page. A quoted example of a bad citation is a quotation, not a citation.

The reason fits in one line of the rule: "a fact only an AI said is a fact nobody checked." That is what the CREW-07 brief showed. The chat did not lie on purpose. It produced plausible steps, one real and one not, and nothing in the chat told me which was which.

## How it is enforced

A rule in a text file is a request. Learn.WitUS, my course platform, made this one a check the same night.

`pnpm lint` runs `scripts/check-no-ai-sources.ts`. It loads every registered course and scans lesson text, quiz prompts and explanations, exercises, recall cards and Sources blocks. It looks for shapes, not names: a parenthetical with an AI as the author, a `Source:` label naming one, "according to" a named chatbot, "generated by AI", "I asked ChatGPT", and reference entries that are a chat. A bare product name passes, so a lesson can still teach what ChatGPT is.

Text in quotation marks, a blockquote or a code fence is protected and reported, so a lesson can show the pattern it warns against. A reviewed exception goes in an allowlist with the course, the lesson, the exact phrase and a one-line reason. A stale allowlist entry fails the run, so the list cannot rot. It started with one entry.

The first run scanned 323 registered courses and 3 JSON courses: 0 violations, 11 protected mentions.

## The list has to grow

A week later, on November 16, a revision of one course found two citations to Grokipedia, an encyclopedia written by AI. Lint had passed. The check knew named chat tools and chat transcripts. It had no entry for an AI-written reference site.

The fix landed that day: a list of AI reference sites, with one entry, `grokipedia.com`, and tests for it. That course's text is gitignored, so CI never sees it. Its two Grokipedia references also sit in the tracked citations file, which CI does see, but the check does not scan that file. Only a run on my machine catches them.

I ran the check again this morning, December 7. It scanned 331 registered courses, 3 JSON courses, 8 local private courses and 21 episode files (one more course could not be read on this machine): 14 AI mentions in citation shape, 11 protected, 1 allowed, 2 violations. The two violations are the same two Grokipedia lines from November. One of them cites "Wikipedia" as "Retrieved via Grokipedia," which is two problems in one line, since my course rubric already calls Wikipedia a pointer to sources, never a citation. They are still open.

So the check works, and it also shows its limit. It catches the shapes I have already seen. A new AI-written site will pass until someone adds it.

## Where the rule lives, and where it does not yet

The paragraph sits in the citation rule in my main rules repo. The commit says it would reach every other repo with the next version of the shared rules block. Version 12 went out on December 5 without it. Today three of my repos carry it in their `CLAUDE.md`: the main rules repo, Learn.WitUS and one other. The rest still have only part one. That is the next fix, not a finished one.

## If you publish with AI agents

- **Ask where each fact came from, line by line.** A fluent brief is not a sourced brief.
- **Mark what you have not checked.** "UNVERIFIED (AI conversation only); do not teach" kept a vendor's hiring counts out of a course, and a correction note kept one unsourced step out.
- **Check shapes, not names.** Banning a word blocks the lessons that teach about it. Banning "according to" a chatbot does not.
- **Protect quotations on purpose,** so a lesson can show the mistake it teaches against.
- **Expect the list to grow.** Every check like this is a record of the mistakes you have seen so far.
- **Scan every file the content lives in.** If your course text never reaches CI, or reaches it in a file the check skips, a green CI says nothing about it.
