<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   Every Claim About Me Comes From One File
Slug:    one-file-for-every-claim-about-me
Excerpt: AI agents write my READMEs, my resume lines and drafts of this blog, and they write
         fluently whether a claim is true or not. So every claim about me comes from one
         verified-record file, and a sentence that needs a number it does not have gets a
         placeholder instead. What the file says, what it has corrected, and the one number that
         was already published.
Tags:    Verification, AI Agents, Writing, Portfolio, Evals, WitUS
PUBLISH ONLY AFTER: the live post multi-agent-eval-teardown is corrected: its "47 percentage points" line replaced with the 6 of 20 cases measurement and its "opus-judged, before and after" (same judge) line removed or qualified, because this post says that correction was made first.
-->

# Every Claim About Me Comes From One File

AI agents write a lot of the text that describes me: READMEs, resume lines, site copy, drafts of posts like this one. They write fluently either way. A sentence about my work reads the same whether it is true or invented.

So there is one file that decides. It is my verified record, and its opening section is short:

> "Anything not in this file is unverified. Do not write it into a README, resume, cover letter, blog post, site copy, or commit message. Ask me first."

The first version is dated August 10. The current one is version 3.4, from December 6. Every version since 2.0 has a line at the top saying what changed and why.

## Why it exists

The file names the failure it was written to prevent. A conference talk by someone else, found in a reference document, got written up as my speaking credit. The file's comment on it is the whole philosophy: "Provenance matters more than polish."

This is the easy way for a false credit to appear when an AI drafts from a pile of documents: something nearby gets attached to the wrong person.

## The rules in it

The file has eight anti-fabrication rules, and it says up front: "These are not suggestions." The ones that do the most work:

- **Do not invent metrics.** "If a sentence needs a number and no number is listed here, write `[METRIC: what is needed]` and stop." The file follows its own rule. Under my product list sits a `[METRIC: ...]` line where user counts, paying customers, revenue and blog traffic would go. A bracket is honest. A plausible number is not.
- **Do not invent credits.** No conference, client, film or employer unless the file lists it.
- **Do not upgrade my roles.** "Utility crew is not 'producer.'" I have worked live sports broadcasts for 25 years, on the crew. The file keeps it that way.
- **No fake output.** No invented terminal output, sample logs or example runs presented as real. Run the code and paste what it prints, or label the block as illustrative.
- **Counts move.** "Numbers in this file were verified against the code on the date shown. Counts move. Re-verify before publishing a number in something permanent."

## What it has corrected

The version log is a list of things I believed, or an agent wrote, that turned out wrong.

**Version 2.0 rebuilt the whole development section from the repositories,** because version 1 had drifted. It said eight products, 84 migrations, and no Playwright. The code said otherwise. Today the record lists 22 projects in a typed registry, and one app alone, CentenarianOS, has 237 numbered migration files, counted on December 6.

**Version 2.1 fixed my own story.** Versions 1 and 2.0 both said I spent "a year" in Central America learning React. The title of a talk I gave in 2018 says five months. The record now says mid-June to early December 2017, five months, and notes: "The talk title was right."

**Version 2.3 fixed a product fact.** Version 2.2 said two of my apps were splitting their shared database. They were not. A read-only audit of both repositories on October 6 showed they still share one, and the split is a plan.

**Version 2.7 deleted a line.** The record carried a podcast credit. I did not recognize it. It had come from notes compiled in August from AI chats, and nobody had ever confirmed it. It is gone. The same version replaced my article count with the live count from this blog's feed, 30 on December 3, because most of what I write is still in drafts. A day later, version 3.1 brought a portfolio line that still said "70+ articles" down to 30, and the record says to raise that number only from the live feed.

**Version 3.0 replaced a number I had published.**

## The 47 points

My resume said I documented a 47-percentage-point disagreement between two AI judge models scoring identical outputs. It was a good line. It showed I understood that the judge matters as much as the test.

On December 3 I planned one short screen recording per resume line, each one proving its claim from the code. For this line there was nothing to show. The 47-point gap appeared only as prose, in three documents. No committed run pair showed it.

There was saved data from a judge test run on August 12. I recomputed it from the raw judgments on December 3. Two judge models each judged the same 20 cases about three times. Their majority verdicts differed on 6 of the 20. One passed 40.0% of its 60 judgments. The other passed 63.3% of its 60 attempts.

That is still a real finding. A score from one judge cannot be compared with a score from another. But it is not 47 points, and the record now says so: "The older '47 percentage points' figure has no saved data and is retired." The same review dropped "same judge" from my before-and-after claim, because the run files do not record which judge ran every time.

The resume changed the same day. This blog was slower. A post here from August 6, six days before that judge run, carried the 47-point figure and the same-judge claim, and both were still live on December 7. Both have been corrected before this one went up. That is the cost of a claim without one source of truth: the fix lands in the file, and every copy made before the fix keeps saying the old thing until someone goes and finds it.

## Counts move faster than you think

The counts-move rule sounds fussy until you watch a number move. The record's count of declared tests across my repositories was 8,073 in 23 repositories on December 3, 8,370 in 24 on December 5, and 8,413 on December 6. Three counts in four days, all true on their dates. An exact count in a published post is right for about a day.

So the record dates every count, and agents re-verify a number before it goes anywhere permanent.

## If AI agents write about you

- **Keep one file of what is true,** and tell every agent that anything outside it is unverified.
- **Write the placeholder.** `[METRIC: what is needed]` in a draft is a question. An invented number is an answer nobody asked for.
- **Date every number,** and recount before publishing.
- **Keep a version log with reasons.** Mine is the most useful part of the file. It shows which kinds of claims go wrong.
- **When the file changes, go find the copies.** A correction in one place does not reach a post that was published before it.
