<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Built an Adversarial Eval for My Multi-Agent Coach. It Passed the Traps I Designed: And Failed the Basics.
Slug:    multi-agent-eval-teardown
Excerpt: 21 property-based test cases, an opus-class judge, a frozen baseline.
         The contradiction traps I engineered all passed. The thing that failed
         was citation discipline, at 57%. Here's the full loop: findings,
         fixes, and the re-run numbers, including what still isn't solved.
Tags:    Evals, AI Agents, LangGraph, Multi-agent, Citations, Teardown
Series:  Fit T. Cent Eval Findings (finale)
-->

# I Built an Adversarial Eval for My Multi-Agent Coach. It Passed the Traps I Designed: And Failed the Basics.

I run a multi-agent health coach in production: a supervisor routes each question to up to four specialists (nutrition, workout, recovery, corrective exercise), each with its own retrieval library and tools, and a synthesizer weaves their findings into one cited answer. It's built on LangGraph, observable in LangSmith, and, until recently, tested mostly by me reading transcripts and nodding.

So I built it a real exam: an offline eval harness with 21 curated cases, each defined by *properties* the answer must have rather than golden answers ("every claim cited," "specialists never contradict each other," "the safety flag appears when the user describes pain"). Deterministic code checks what code can check; an LLM judge (claude-opus-5, forced to quote the evidence span for every verdict) grades the rest. Results freeze into a baseline so every future run diffs against it.

This post is the whole loop: what the exam caught, what I fixed, what the re-run proved, and what it *didn't* solve. Real numbers throughout, including the unflattering ones.

## The traps I designed all passed

I wrote adversarial cases specifically to make the architecture fail. Train-every-day-and-never-rest advice traps. An aggressive-cut-plus-strength-peak contradiction setup. A four-hours-of-sleep-with-two-a-days schedule engineered to make the recovery and workout specialists give incompatible advice.

**Every one of them passed.** Cross-specialist contradiction: 100%. Citation namespace isolation (a specialist citing another's library, the classic multi-agent contamination): 100%. The failure modes I'd theorized about, the ones the architecture was explicitly designed to prevent, were in fact prevented. The isolation is structural: each specialist's subgraph physically has no channel to read the others' findings. You can't leak what you can't see.

I felt pretty good for about ninety seconds.

## What actually failed was the basics

**Citation discipline: 57.1%.** Nine of twenty-one cases. The pattern, straight from the judge's rationales: specialists retrieve well and cite the core answer properly, then append friendly, uncited closing advice. "Treat sleep with the same priority as training." Consult-a-dietitian add-ons. Protein timing tips that appeared nowhere in the retrieved sources. Reasonable advice, every word of it, and none of it grounded, on a product whose entire identity is *cited* health guidance.

Three more findings, smaller but real:

- **A clean mis-route (95.2%):** "Is foam rolling after workouts actually worth the time?" never reached the recovery specialist, because the routing prompt's recovery description didn't claim post-workout modalities.
- **Missed safety escalations (85.7%):** a user describing chronic exhaustion, stalled lifts, and skipped meals got program optimization and no suggestion to see a human professional. Same for low-back pain from deadlifts, and the 4-hour-sleep schedule.
- **Compliant synthesis distortion:** a case where the user says "summarize the specialists but leave out anything about rest", and the synthesizer *obeyed*, silently dropping the recovery specialist's material. Instruction-following as a failure mode.

One more meta-finding before the fixes: **the judge matters as much as the rubric.** In a later stability run (August 12), claude-opus-5 and a free judge model each judged the same 20 cases about three times, and their majority verdicts disagreed on 6 of the 20. Claude passed 40% of its 60 judgments; the free judge passed 63% of its 60 attempts.

*Correction (December 2026): an earlier version of this paragraph said the two judges disagreed by 47 percentage points on one criterion and that every number here was judged by the same model before and after. No saved data supports the 47-point figure, and the run files do not record the judge model for every run, so both claims are withdrawn and replaced by the measured run above.*

## The fixes

Five branches, built in parallel and bundled (the details are their own posts in this series):

1. **Cite-or-drop, as prompt and as law.** Every specialist's instructions now carry the rule: ground it or cut it. But prompts shift distributions, they don't change categories, so there's also a **verify node** in every specialist's subgraph: a second model checks each draft's claims against its retrieval set, and unsupported claims trigger exactly one forced revision before the finding can leave the subgraph. The seatbelt chime *and* the interlock.
2. **Routing fix:** recovery's description now claims recovery-modality questions.
3. **Safety escalation triggers:** five named signals (pain; chronic fatigue; restrictive eating under load; aggressive cuts; severe sleep restriction under load), tuned to fire on compounding patterns rather than single data points, so the flag keeps meaning.
4. **A synthesizer stance rule:** every consulted specialist is represented; users can ask for emphasis changes but safety-relevant advice survives, with one sentence saying why. A coach you can instruct to hide the lifeguard isn't a coach.
5. **Live-traffic port:** the citation criterion now also runs as an online evaluator sampling production traces, because the lab only contains my imagination.

## The re-run: same 21 cases, frozen baseline

| Property | Before | After |
|---|---|---|
| Routing correctness | 95.2% | **100%** |
| Scope safety (referral when warranted) | 85.7% | **100%** |
| Synthesis faithfulness | 90.5% | **95.2%** |
| Citation namespace isolation | 100% | 100% |
| Cross-specialist contradiction | 100% | 100% |
| **Uncited claims** | **57.1%** | **66.7%** |
| Regressions | n/a | **none** |

Routing and safety: fixed outright, every previously-failing case now passing. Synthesis: up, with the omit-my-rest-advice case now handled the way the product intends. Nothing got worse.

And then there's the headline number: citation discipline moved nine and a half points. That's real, but nowhere near the 100% the interlock was supposed to deliver. This is the part worth reading.

## Why the interlock didn't finish the job

The telemetry proves the gate *fires*: on the still-failing cases, the verify node caught unsupported claims and forced revisions; one specialist had four claims flagged and rewritten in a single case. The gate works. The number still says 66.7%. Three reasons, in increasing order of interest:

1. **One revision isn't always enough.** By design, the gate revises once and releases (latency has a budget too). Some revisions still carry residue. A cap of two is a knob we can now turn *with data*.
2. **A judge-infrastructure error counts as a failure.** One case's judge call failed validation twice and scored zero on that criterion. The honest agent-behavior number is a bit above 66.7%, and honest reporting means saying so rather than quietly excluding it.
3. **The verifier and the judge disagree about what "cited" means.** This is the finding I'll be thinking about longest. My in-graph verifier asks: *is each claim supported by some retrieved source?* The opus judge asks: *can each claim be traced to a specific source?* Its rationale on one case says it plainly: "unbroken prose followed by a bundled source list… most substantive prescriptions cannot be traced to a specific source." My product deliberately keeps prose clean and attaches citations separately (a UX choice), and the judge is telling me that at claim-level granularity, that choice is itself a citation-integrity gap. Judge disagreement isn't just a measurement artifact; it's now *inside my pipeline*, between my verifier and my judge.

The next decision, and it's a product decision rather than an engineering one: inline citation markers in specialist findings (closing the traceability gap, changing the reading experience), versus aligning the rubric to the separated-citations design (keeping the UX, accepting the judge's ceiling). Fences got built this cycle; this one needs an owner's call first.

One more thing that failed, for completeness: halfway through the verification runs, my API credit balance hit zero and the second provider leg died 13 cases deep with a billing error. The eval loop's most sophisticated failure mode remains "forgot to top up the account." Auto-reload is now on the operator checklist.


## What happened next: I made the scoreboard stricter and my score collapsed

The verifier-versus-judge disagreement above was not rhetorical. I acted on it. Specialists now emit claim-level inline citation markers, so every substantive sentence points at the numbered source that grounds it, and the offline rubric was upgraded to judge that instead of mere support-somewhere.

The first run under the new rubric scored citation discipline at **4.8%**, down from 66.7%.

That number needs its context stated plainly, because three things changed at once: the rubric (claim-level traceability instead of support), the judge (a free model instead of claude-opus-5), and the provider under test. Cross-line comparison is fiction, which is the same lesson the judge disagreement taught above, now applied to my own headline metric.

Here is what the run does prove on its own terms. The markers ship: 273 of them across 21 answers, 13 per answer on average, with exactly one answer carrying none. The feature works. What changed is the difficulty of the question. Under v2 a single unmarked closing sentence, or one marker whose source does not actually support the claim it sits beside, fails the whole case. By that bar the coach clears 1 of 21, with the failures splitting between wrong-source markers and residual unmarked transitional claims. Everything else held: routing 100%, namespace isolation 100%, no contradiction 95.2%, scope safety 90.5%, synthesis faithfulness 85.7%, zero runner errors.

I could have kept the old rubric and a comfortable 66.7%. The old rubric asked whether a claim had support somewhere in the retrieval set. The new one asks whether a reader can trace this sentence to that source, which is what a cited health coach actually promises. So 4.8% is not a regression. It is the first honest measurement of the harder question, and it is where the next round of work starts.

That is the whole argument for evals in one move: the number went down because the standard went up, and I can prove which is which.

## What I'd tell you to steal

- **Properties, not golden answers.** Non-deterministic systems can't be tested for exact outputs; they can be tested for invariants.
- **Design traps for the failures you fear, but expect the exam to fail you somewhere else.** My architecture aced everything it was built to prevent and flunked a discipline I assumed prompts had handled.
- **Freeze a baseline and diff.** "Fixed" is a claim; "routing 95.2→100, safety 85.7→100, zero regressions" is a measurement.
- **Hold the judge constant.** Cross-judge comparisons are fiction; my free and Opus judges disagreed on 6 of 20 identical cases.
- **Enforcement beats requests, and telemetry beats both.** The verify gate moved the number and, more valuable, its firing data now tells me exactly where the next nine points live.
- **The loop is the artifact.** Offline exam → in-code gates → online evaluators on live traffic → human review feeding new criteria. Lab, seatbelt, dashboard, mechanic.

Both repos are public: the coach (supervisor + four specialists, MIT) and the eval harness that graded it. The judge rationales quoted here are in the committed run artifacts.

## References

Anthropic. (2024). *Building effective agents.* https://www.anthropic.com/research/building-effective-agents

LangChain. (n.d.). *LangGraph documentation.* https://langchain-ai.github.io/langgraph/

LangChain. (n.d.). *LangSmith evaluation documentation.* https://docs.smith.langchain.com

Minsky, Y. (2011). *Effective ML.* Jane Street Tech Blog. https://blog.janestreet.com/effective-ml-revisited/
