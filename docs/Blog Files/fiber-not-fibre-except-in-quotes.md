<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   Fiber, Not Fibre, Except Inside the Quotation Marks
Slug:    fiber-not-fibre-except-in-quotes
Excerpt: On October 8 a course series in my learning app was called "From Fibre to Fabric," and I
         made American spelling a rule for every repository on my shared-rules list. The hard part was the
         exception: a quotation keeps its source's spelling, so converting 682 words needed a
         script that proves no quoted passage changed. Where the rule held, and where my own
         prompts overrode it.
Tags:    Writing, Style Guides, AI Agents, Curriculum, Learn.WitUS, WitUS
PUBLISH ONLY AFTER: from-fiber-to-fabric-and-the-loop is live (this post links it).
-->

# Fiber, Not Fibre, Except Inside the Quotation Marks

On October 8, 2026, an existing course, Knot-Tying & Rope Work, joined a series in Learn.WitUS, my course platform. The commit that afternoon read "Knot-Tying & Rope Work joins From Fibre to Fabric as FIBRE-01." Fibre, with the British spelling.

I don't know exactly why the series started British. Its research notes did: the file was called `2026-10-05-00-fibre-sources-and-what-can-be-taught.md`, and some of its best sources spell the word that way, including a 2020 *Scientific Reports* paper titled "Direct evidence of Neanderthal fibre technology and its cognitive and behavioral implications" (Hardy et al., 2020). An agent that reads British sources all day writes the way its sources write. That is reasonable, and it is not my voice.

So I said to use "fiber." By evening the series was From Fiber to Fabric, slug `from-fiber-to-fabric`, renamed everywhere it appeared. (The series itself, and how its courses were built, is the subject of [From Fiber to Fabric, and the Loop Back to the Garden](/blog/from-fiber-to-fabric-and-the-loop). This post is about the spelling.) That same day I said the bigger thing: "always use the American English spelling, that should be an ecosystem rule."

## What the rule says

I wrote the rule into my shared rules file that night, as a new section of the block every repository's agent instructions carry. It shipped six days later, merged with another rule as version 5. It reads, in part:

> Everything written in this ecosystem uses **American English spelling**: product copy, course and lesson text, quiz items, docs, plans, commit messages, and agent output ("fiber" not "fibre", "color", "gray", "center", "catalog", "organize", "program", "license" as the noun). Never change spelling inside a quotation or the title of a cited work: a source is quoted as printed.

The first sentence is the easy part. The second is the part that takes work.

## Why one spelling at all

A learner who reads "colour" in lesson 3 and "color" in lesson 5 does not think "two conventions." They think nobody read the course. The same goes for a quiz where one option says "labour" and the next says "labor."

That is not hypothetical. Later in October, a cloud session rewriting quiz answers in one batch of courses reported back: "A few questions now mix British and American spelling." Mixed spelling is what you get by default when many agents write in many sessions from many sources. One rule is the only way the whole catalog reads as one voice.

## Why the exception matters more than the rule

My courses quote their sources a lot. A quotation is a promise: these are the words the source printed. If a find-and-replace turns "labour" into "labor" inside a quotation, the course now quotes words the source never printed. That is a misquotation, made by a tool, in a course that asks learners to trust its citations. The same goes for the title of a cited work. Change its spelling and the reference no longer matches the thing a reader would look up.

Here is the boundary in one quiz question, from a course called The Slide Rule. The question asks what slowed science by the late 1500s, according to the source. On October 14, two of the course's answer options still said "labour," and the fix changed them:

- The answer option, written by the course, now reads "The labor of calculation."
- The explanation, which quotes the source, still reads "The continually increasing complexity and labour of numerical calculation."

Same word, same question, two spellings, and both are correct. The option is the course talking. The explanation is the source talking.

## Converting 682 words without touching a quote

The same night I set the rule, four existing courses were converted: Making String, Crocheting and Knot-Tying from the fiber series, plus Manure and Compost. The commit counts 682 words changed in course prose: fibre, colour, centre, catalogue, mould, millimetre, practise as a verb, and similar.

A plain search and replace could not do that safely, so the agent wrote a small script, `americanize.py`. It has a dictionary of 99 entries (British form to American form) and it walks each course file, which is TypeScript with the lesson text inside strings. It changes words only in prose. It skips:

- code and code comments;
- anything inside quotation marks, in a string or in lesson text;
- lines that start with `>`, which are blockquotes;
- the `## Sources` block of a lesson;
- figure lines;
- any line with an odd number of quotation marks, because the script cannot tell where that quote starts or ends, so it leaves the whole line alone.

Then it proves it. Before writing, it collects every quoted passage in the file as it was, collects them again from the converted text, and refuses to continue if the two lists differ. The failure message is one line: "a quotation changed." The commit records that check, plus the repo's guards, audits and 1,198 tests passing.

The point is not the script. It is that the check could fail. A conversion that only claims to have skipped the quotes is a promise. A conversion that compares the quotes before and after is a fact.

## Where the rule slipped

**It waited six days to go out at all.** My propagation script switches a branch in each repo it updates, and another agent was working in one of them on October 8. So the rule waited. On October 14 it went out as a branch to 23 repositories, cut through throwaway git worktrees so no checkout moved, and it took effect in each one as I merged it. Until then only the course app's memory notes carried it.

**My own prompts overrode it.** In late October I ran batches of quiz rewrites in cloud sessions. Every prompt in those batches said: "Keep each file's existing spelling convention." The sessions did as told, and they were right to flag the conflict. One wrote: "I kept it as you asked, even though CLAUDE.md asks for American English. That may be worth a separate decision." An agent will follow the instruction in front of it over the rule in the repository. If those disagree, the instruction wins, and the person who wrote both is the one who has to notice.

**Nothing checks it.** The rule is text that agents read. No lint step fails a build on "colour." On the course app's main branch as of December 6, 139 of the 329 course files contain at least one of thirteen British spellings I searched for. Some of those are inside quotations, where they belong. Some are not: the course on predatory lending products says, in its own prose, that a lender holds "a state licence" and takes "a post-dated cheque." I have not counted how many of the 139 are prose. And the script that does the safe conversion lives in a gitignored notes folder, not in the repository, so the next session has to know it exists.

## What I would tell someone running many projects with AI agents

- **Pick one spelling and write it down where every agent reads it.** Agents absorb the spelling of what they read. Your sources will not agree with each other.
- **Write the exception into the rule, not into your head.** "American spelling" without "except quotations and cited titles" is an instruction to misquote.
- **Make the conversion prove it left quotes alone.** Compare every quoted passage before and after, and stop on any difference.
- **Read your own prompts against your rules.** A prompt that says "keep the existing convention" quietly repeals a rule for that session.
- **Put the tool in the repo.** A safe converter in a gitignored folder is a converter the next agent will rewrite, maybe without the quote check.

The next step for me is the one the last two points describe: commit the converter with its quote check, and add a report that lists British spellings outside quotations so the old courses can be converted the same careful way.

## References

Hardy, B. L., Moncel, M.-H., Kerfant, C., Lebon, M., Bellot-Gurlet, L., & Mélard, N. (2020). Direct evidence of Neanderthal fibre technology and its cognitive and behavioral implications. *Scientific Reports, 10*, Article 4889. https://doi.org/10.1038/s41598-020-61839-w
