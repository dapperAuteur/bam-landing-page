<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Compared What I Built to the AI Factory Talks
Slug:    i-compared-what-i-built-to-the-ai-factory-talks
Excerpt: I watched talks on AI software factories, skills, harnesses and ontologies, then held my
         own setup up against them. I am ahead on one thing they skip: saying where every fact
         came from. I am behind on most of the rest, and the 333 courses I now have to rebuild
         are the bill.
Tags:    AI Agents, Operating Model, Claude Code, Course Design, Engineering Judgment, Learning in Public
authorship: "human-written-ai-drafted"
synopsisPlaceholder: "BAM writes this before publishing."
PUBLISH ONLY AFTER: BAM has read it (no feature gate). Re-read on the day: the checklist line count (`gemini/witus/plans/user-tasks/02-bam-checklist.md`, 1,216 lines on 2026-12-13), the shared rules version (v13), and the status-report skill (witus plan 44): if `.claude/skills/status-report/SKILL.md` has merged, change "is planned" to "is built" in the skills section. The talks themselves are not cited; each idea is cited to a page fetched 2026-12-13. Links nothing.
-->

# I Compared What I Built to the AI Factory Talks

I build and run about two dozen apps by myself, and AI agents write most of the code. Over the last few weeks I watched talks about how teams are organizing that kind of work. Four ideas kept coming up: AI software factories, AI skills, AI harnesses, and ontologies for AI.

So I did what I would ask anyone else to do. I wrote down what I actually built, found a published definition for each of the four ideas, and compared them honestly.

## What I built

These are the pieces, each with the file where it lives.

1. **One set of rules for every app.** The process rules live in one file, `gemini/witus/docs/shared-rules.md`, now at version 13. A script writes that block into the rules file of every app and pushes a branch in each one, so I only do the merges.
2. **A course rubric with gates.** My course rubric, `claude/witus-learn/docs/course-method/course-creation-rubric.md`, version 1.7, has five stages and pass-or-fail gates: ten on the brief, seventeen on the build, and four more before a course can ship.
3. **Checks on the writing that fail the run.** My course platform's lint command runs 19 checks after the code linter. Four of them guard the words: no em dashes, none of the phrases that mark AI writing, no AI tool cited as a source, and no quiz whose right answer gives itself away by being the longest.
4. **Rules the code enforces.** For example, a check in my main repository's CI fails when two of my app registries disagree about which apps exist.
5. **Database changes that run on merge.** My rule is that a migration runs by itself when the change reaches `main`, with a written way to run it by hand when the automation breaks.
6. **A delivery dashboard.** My admin site has a page for the five DORA delivery measures (how often I ship, how long a change takes, how often a deploy fails, how fast it recovers, how much rework) plus what each change cost. If a production deploy stays broken for more than an hour, I get one email. The definitions are in `gemini/witus/docs/02-dora-metrics.md`.
7. **A cost tab.** A running table of what my coordinating sessions cost, by day.
8. **Operator tasks.** Anything I have to do outside the editor, like a dashboard setting or a merge, becomes a file that says what it blocks.
9. **Sources approved before writing.** No course lesson is written until I, or the teacher who owns the course, approve its list of sources.
10. **No AI sources.** No lesson may cite an AI tool or a chatbot answer as the source of a fact. A lint check enforces it.
11. **Found-with-AI labels.** When an AI search helped find a source, the source says so.

## The four ideas, as published

**An AI software factory.** StrongDM's team describes theirs as "non-interactive development where specs + scenarios drive agents that write code, run harnesses, and converge without human review," and gives two rules: "Code must not be written by humans" and "Code must not be reviewed by humans" (McCarthy, 2026). In plain terms: a written description goes in, agents build, machines check, and people step in only for the exceptions. One detail stood out. They keep their test scenarios outside the code, like a held-back answer key, because an agent can quietly rewrite a test to match the code (McCarthy, 2026).

**AI skills.** Anthropic's documentation says "Skills are reusable, filesystem-based resources that give Claude domain-specific expertise: workflows, context, and best practices that turn a general-purpose agent into a specialist" (Anthropic, n.d.). A skill is a named procedure in a folder. The agent loads it only when the task calls for it.

**An AI harness.** LangChain's engineering blog puts it in one line: "If you're not the model, you're the harness. A harness is every piece of code, configuration, and execution logic that isn't the model itself" (Trivedy, 2026). That includes the tools, the hooks that run checks at set moments, and the memory files an agent reads when it starts.

**An ontology.** In knowledge engineering, Tom Gruber's definition is the standard one. An ontology "defines (specifies) the concepts, relationships, and other distinctions that are relevant for modeling a domain," written as definitions of a shared vocabulary with rules for using it (Gruber, 2009). For AI work, it means one declared set of words that every tool agrees on.

## Where I am ahead: saying where a fact came from

The pages I read on these four ideas are about whether the work runs. None of them asks where a fact came from, or whether the reader is told what an AI wrote.

My course rubric asks both. A brief may contain no number, date or quotation that was not read on a fetched page. A source list is approved by a person before a lesson is written. No AI answer is ever the source. A source an AI search found carries a label. And this blog now tells readers, on every post, whether an AI wrote it, drafted it, or helped research it.

That matters for my work because I publish courses that teach facts. A test suite can be green while a course cites a report that does not exist. A factory that checks only whether the software runs would ship that course.

## Where I am behind

**My gates are people, and the main person is me.** The factory's rule is no human review. Mine is the opposite: I approve every sources packet, every course brief and every merge. My plan to rebuild the courses I made before the rubric existed needs about 333 packet approvals and 333 brief approvals from me. At one wave of eight courses a week, that is about 40 weeks of my reading. For facts, I want a person in that seat. For code, my merge click adds less than it looks like. On October 31 a check found two production deploys of a critical security patch that had failed about 24 hours earlier, while their tasks said "merged." I had merged them, and for a day nobody checked the deploy. That is why my rules now say merged is not done until the deploy is green.

**My procedures are prose, not skills.** My rules live in long instruction files and plans. Every helper agent I start learns the procedure again from a brief I write. My main repository's skills folder holds only a vendor's database skills. None of my own procedures is packaged as a skill yet. The first one is planned: the procedure that writes my status reports.

**My state lives in a checklist I keep by hand.** The list of everything waiting on me was 1,216 lines on December 13. Task files sit across my repositories, and a script copies them to one admin page. The words in them drift. On October 31 a count found 1,186 task files still open across the apps, and 473 of them were already done. An ontology would give "task," "blocks," "merged" and "deployed" one meaning that every tool reads. I have conventions, not a vocabulary.

**I built the volume before the gates.** My course platform has 337 course files. Every one was built before the rule that sources are approved first, and most came in the summer: 41 in June, 137 in July, 94 in August. A check of 10,189 citations found that only 70 percent of the ones a script could check matched the page they pointed to (4,257 of 6,107). The rebuild plan estimates about 26,700 credits of AI time on top of my reading. That is the bill for building first and writing the standard second.

**What I have that I did not name.** By the harness definition, I do have one. Hooks refuse commits on `main`, a stop hook asks whether the docs were updated, and every app's instruction file is a memory file. I built it piece by piece, after each mistake, without calling it a harness.

## What I'd do differently

Gates first, then volume. If I started again, I would write the course rubric before the first course, package each procedure as a skill the second time I typed it out, and give my task files one shared vocabulary before there were a thousand of them. What's next is that order, starting with the status report skill, while keeping a person at the gates where a fact meets a reader.

## References

Anthropic. (n.d.). *Agent Skills*. Claude Platform Docs. Retrieved December 13, 2026, from https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview

Gruber, T. (2009). Ontology. In L. Liu & M. T. Özsu (Eds.), *Encyclopedia of database systems*. Springer. https://tomgruber.org/writing/definition-of-ontology/

McCarthy, J. (2026, February 6). *Software factories and the agentic moment*. StrongDM AI. https://factory.strongdm.ai/

Trivedy, V. (2026, March 10). *The anatomy of an agent harness*. LangChain. https://www.langchain.com/blog/the-anatomy-of-an-agent-harness
