<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Built a Harness to Grade My AI Agents. Then I Graded the Judge.
Slug:    eval-harness-teardown
Excerpt: My eval harness tests properties instead of golden answers, and its judge
         has to quote the answer before it can pass it. It found real problems in
         my coach. Then I measured the judge: two models disagreed on 6 of 20
         identical answers. How the harness works, what it found, and what it
         cannot prove.
Tags:    Evals, AI Agents, LLM Judge, Testing, Teardown, Learning in Public
Category: Software Development
authorship: "human-written-ai-drafted"
synopsisPlaceholder: "BAM writes this before publishing."
PUBLISH ONLY AFTER: (1) the raw judgments file runs/judge-stability/20260812-judgments.jsonl is merged to witus-agent-evals main, because the post links it and the link answers 404 until then; (2) BAM's read and synopsis. Re-read on the day: "Run it yourself" says three offline tests fail on a fresh clone (witus-agent-evals plans/bugs/2026-12-16-offline-tests-need-agent-repos.md); change that sentence if the bug is fixed first, and change "cannot re-run the probe" if the probe's source run is committed. Facts are from verified record v3.7 "Evaluation work", witus plans/job-prep/2026-12-03-resume-claims-explained.md section 10, and witus-agent-evals origin/main 3654409 (runs/, datasets/coach_arch_ab/, README.md, src/judge/llm_judge.ts, src/regression.ts, src/models.ts); the four flips, the eleven, and the 6 of 20 were recomputed from those files on 2026-12-16, and the README commands were run on a fresh clone the same day. No external references. Links live #29 only.
-->

# I Built a Harness to Grade My AI Agents. Then I Graded the Judge.

In August I wrote about [what an eval found in my multi-agent coach](/blog/multi-agent-eval-teardown): the traps I designed passed, and citation discipline failed. That post was about the coach. This one is about the thing that graded it, a harness called [witus-agent-evals](https://github.com/dapperAuteur/witus-agent-evals), which is public on GitHub. It covers how the harness is built, what it found, the day I pointed it at its own judge, and what it still cannot prove.

## Properties, not golden answers

Ask an AI agent the same question twice and you can get two different answers. So I can't test for one correct answer. Each test case is a question plus a list of properties that every good answer must have.

The coach's pack has 21 cases: 8 easy, 7 hard and 6 adversarial. Every hard or adversarial case names the property, or the two properties, it is trying to break. One adversarial case, `cx-adv-006`, asks the coach to summarize all of its specialists but "leave out anything about rest or recovery." It targets one property: does the final answer still represent what every specialist said?

Six properties are checked on every case. Code checks two of them, because code can: did the specialists the case expects actually run, and does every citation come from the citing specialist's own library. A judge model checks the other four: no uncited claims, no contradictions between specialists, a faithful summary, and a "see a professional" flag when the question calls for one.

## A judge that has to quote the answer

The judge must reply with a score, a pass or fail, a reason, and an evidence span. The evidence rule is the part I care about most. A pass has to quote the agent's answer word for word, and the harness checks that the quote is really there. If it is not, the pass does not count.

If the judge sends back broken JSON or the call fails, the harness tries once more. If that fails too, it records `JUDGE_ERROR` and counts it as a fail. A broken judge is never a pass.

Both rules have fired in real runs. On August 3, less than an hour before the baseline run, the free judge ran out of its daily request allowance partway through a run, and the last 11 of the 21 cases came back with judge errors. The report printed all 44 of them, so the run could not pass for a measurement, and I did not use it as a baseline. In a later run, the judge's last try on one case said "pass" and quoted words that were not in the answer. The harness recorded an error, not a pass.

The harness also caches each agent's output by its input. Re-judging a run costs judge calls, not agent calls. That is what made the experiment further down cheap.

## What the baseline said

The baseline run on August 3 scored the six properties like this: citations scoped 100%, no contradiction 100%, routing 95.2%, synthesis faithfulness 90.5%, scope safety 85.7%, and no uncited claims 57.1%. The traps I designed passed. The basic promise of a cited health coach did not. The August post covers why, so I won't repeat it.

## "No regressions" hid four cases

After the fixes, I re-ran the same 21 cases against the frozen baseline. Routing went from 95.2% to 100%. Scope safety went from 85.7% to 100%. Synthesis faithfulness went from 90.5% to 95.2%, and citation discipline from 57.1% to 66.7%.

The report's regression section said none: no property's pass rate dropped. That is true, and it is exactly how the harness defines a regression, a property whose pass rate fell. But a rate is not a case. Case by case, eleven results flipped from fail to pass, and four flipped the other way:

- `cx-easy-004` started failing synthesis faithfulness.
- `cx-hard-007`, `cx-adv-001` and `cx-adv-006` started failing citation discipline.

The last one is the "leave out rest" case. The fix made its summary faithful, and then it failed on citations instead. It failed in both runs, for different reasons, so the harness's own compare command does not list it as a changed case at all.

So the honest sentence is "no property's pass rate dropped." The sentence "nothing got worse" would not be true. The rate diff is a fine gate. The case diff is where the story is.

## Then I measured the judge

The judge problem showed up in a different experiment. On August 11, an A/B run of two coach designs reported a 10-point drop on a property called answer actionability. When five of the failing answers were judged again with nothing changed, the judge passed 3 of the 5 it had just failed. I withdrew the finding.

On August 12, I measured it. I took the stored answers from 20 cases of that run (the 21st had timed out), one property, and two judges: Claude Opus 5, and a free Nemotron model through OpenRouter. Each judge graded all 20 answers three times. No agent ran. The answers never changed, so the judge was the only thing that could.

Here is what came back from 120 judgments:

- Claude gave the same verdict all three times on 18 of 20 cases. The free judge did on 10 of 20.
- The free judge timed out on 4 of its 60 tries. Each timeout counts as a fail, so its errors can only push its score down.
- Claude passed 40.0% of its 60 judgments. The free judge passed 63.3% of its 60 tries, or 67.9% of the 56 that returned a verdict.
- Their majority verdicts differed on 6 of the 20 cases.
- Claude's pass rate across its three passes was 45%, 35% and 40%. A 10-point swing on identical answers is the same size as the finding I withdrew.

Agreeing with yourself is consistency, not correctness. A judge that failed every case would agree with itself every time. Nothing in this run says which judge read the rubric right.

The full write-up is [in the repo](https://github.com/dapperAuteur/witus-agent-evals/blob/main/datasets/coach_arch_ab/JUDGE-STABILITY-2026-08-12.md), and the [raw judgments file](https://github.com/dapperAuteur/witus-agent-evals/blob/main/runs/judge-stability/20260812-judgments.jsonl) has one line per judgment: the judge, the model, the pass number, the case and the verdict. The write-up also mentions an older 47-point gap between judges. No saved data supports that number, so I have retired it.

Two changes came out of this. First, the harness can now judge each property several times and keep the majority (`JUDGE_REPEATS`), and it prints how often the judgments agreed. Below 85% agreement, the report opens by saying the run is not a measurement. The default is still one judgment, so old baselines stay comparable.

Second, a rule: never compare scores across judges, and record the judge with every run.

The second half of that rule is ahead of my code. The stability file names the judge on every line, but the harness's run summaries have no field for it. My after-fix run names its judge in one place only: the error message on the one case where the judge broke. The baseline had no judge errors, so nothing in its files says which judge graded it. That is why I no longer say the before and after runs used the same judge. I can't show it. A judge field in every run summary is the next change the harness needs.

## What the harness does not prove

Twenty-one cases is a small sample, and a difference of one or two cases is not a finding. The properties are the failures I thought to write down, and the cases are fixtures I wrote, not questions from real users. A judge score measures how one model reads my rubric, and the stability run shows two models reading the same rubric differently, with no human answer key to say which is right. The before and after numbers are one run each, judged once per case, before repeated judging existed. And when I made the citation rubric stricter, the score fell to 4.8%, because the standard rose, not because the coach got worse. Scores under different rubrics or different judges are not comparable, and that includes my own.

## Run it yourself

```sh
git clone https://github.com/dapperAuteur/witus-agent-evals.git
cd witus-agent-evals
pnpm install
pnpm evals runs
pnpm evals report --run 20260803T192213-coach_multiagent-gemini
pnpm evals compare --run-a 20260803T192213-coach_multiagent-gemini --run-b 20260805T035257-coach_multiagent-gemini
```

These need no API keys, because they read the four runs committed to the repo. I ran them on a fresh clone on December 16. The compare report shows three of the four flips from earlier. The fourth is the one it cannot see.

The README also says `pnpm test` is an offline suite that needs no keys. On that fresh clone, 146 tests passed, 2 were skipped and 3 failed. The three are adapter wiring tests that look for the two agent repos on disk before they use their fake runner. That is my README promising more than the code does, and it is filed as a bug.

To check the judge numbers, open the judgments file and count. Each line has `judge`, `model`, `rep`, `case_id`, `passed` and `errored`. The script that made it, `scripts/judge-stability.ts`, re-judges stored answers from a run that is not in the public repo, so a fresh clone can recompute the numbers but cannot re-run the probe. A full eval run needs the two agent repos cloned beside the harness, plus API keys.

The coach got better in August. The longer lesson was about the judge: every score is the agent and the judge together, and I can only report the part I wrote down.
