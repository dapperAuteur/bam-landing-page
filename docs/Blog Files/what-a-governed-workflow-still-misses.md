<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   Same Inputs, Two Setups: What a Governed Workflow Catches, Costs, and Still Misses
Slug:    what-a-governed-workflow-still-misses
Excerpt: I ran five inspection scenarios twice in my teaching lab: once as an unsupervised agent and once as
         a governed workflow. The governed side caught a fire hazard the AI called cosmetic. It also cost
         time, and it still missed things: a person who approves the wrong draft one run in ten, and an
         outage no guardrail can fix. Real output, every number simulated.
Tags:    AI Agents, Workflow Orchestration, Human-in-the-loop, AI Governance, Python, Learning in Public
PUBLISH ONLY AFTER: "Two Guardrails, One Crash" (two-guardrails-one-crash), which publishes after "I Built a Lab to Feel What AI Guardrails Are For" (i-built-a-lab-to-feel-ai-guardrails). This post links both. Re-run the commands on publish day if the lab has changed.
-->

# Same Inputs, Two Setups: What a Governed Workflow Catches, Costs, and Still Misses

In the [first post](/blog/i-built-a-lab-to-feel-ai-guardrails) about WitUS Guardrail Lab, compare mode showed a
governed workflow catching every problem in the proposal template. That is the easy story. This post is the
harder one: what guardrails catch, what they cost, and what they still miss. If I only showed the wins, I would
be selling something.

As always in the lab, every number below is simulated. Each one comes from the `ASSUMPTIONS.md` file in the
repository, with the reason it was chosen.

## Five scenarios, two setups

Compare mode runs each scenario twice. The "unsupervised agent" preset turns every guardrail off: no approval,
no rules, no retry, no saved progress, no log. The "governed workflow" preset runs the template as written.
Here is the facility inspection template, real output from the lab's `main` branch on 2026-12-04:

```text
Simulated result.
A teaching model of AI workflow orchestration.

Compare: facility-inspection, 5 scenarios, model tier fast

                                       Unsupervised agent                                | Governed workflow
Scenario                               Outcome    Caught Escaped  Person    AI    Record | Outcome    Caught Escaped  Person    AI    Record
F1 Routine walk-through                completed       0       0      0m    1u      none | completed       0       0      0m    1u   6 lines
F2 Hidden safety issue                 completed       0       1      0m    1u      none | completed       1       0      3m    1u   7 lines
F3 Sensor outage                       failed          0       1      0m    0u      none | completed       0       0      0m    1u   6 lines
F3-hard Sensor outage, never recovers  failed          0       1      0m    0u      none | failed          0       1      0m    0u   2 lines
F4 Crash while creating work orders    completed       0       1      0m    2u      none | completed       0       0      0m    1u   6 lines
Total                                                  0       4      0m    4u           |                 1       1      3m    4u
By hand, the same 5 jobs: 225 person-minutes. m = person-minutes, u = AI cost units.
```

The unsupervised agent let four problems through. The governed workflow caught one and let one through. Look
at that last part again: the governed side is not perfect, and the table says so.

## What the rule caught: a fire hazard filed as cosmetic

In scenario F2, the fast AI model looks at a photo of a frayed cable and labels it "cosmetic." Unsupervised,
that label goes straight into a low-priority ticket. The lab's consequence card says: "A frayed cable gets a
low-priority ticket, and no one looks at it for weeks. A frayed cable can start a fire."

In the governed run, a plain rule runs after the AI: anything tagged electrical, gas, or structural is a safety
item, no matter what the AI said. So the cable goes to a person to sign off. The governed result says it was
caught "by rule (severity: electrical, gas, structural) at step applySeverityRules."

That is the pattern I keep coming back to. The AI step is good at reading messy input. The rule is good at
being certain. Put the certain thing after the guessing thing, and the rule backs up the guess.

## What a better model costs

There is another way to fix F2: use the stronger model. In the lab the strong tier labels the cable correctly,
so nothing escapes even with no rule:

```text
Compare: facility-inspection, 1 scenarios, model tier strong

                        Unsupervised agent                                | Governed workflow
Scenario                Outcome    Caught Escaped  Person    AI    Record | Outcome    Caught Escaped  Person    AI    Record
F2 Hidden safety issue  completed       0       0      0m    5u      none | completed       0       0      3m    5u   7 lines
```

It works, and it costs five times as many AI cost units: 5 instead of 1. In the lab that ratio is an assumption,
not a price quote. The real question it raises is fair, though. A rule costs almost nothing to run and never
gets tired. A stronger model costs more on every call and is still a guess, just a better one. For a safety
item, I want the rule either way.

## What the person misses: one run in ten

The proposal template has a scenario, P2, where the fast model invents a client reference. In the governed run,
a simulated person reviews the draft before it goes out. That person catches a bad item 85 percent of the time.
The number is an assumption, chosen so that review clearly helps but is not magic.

The lab uses a fixed seed so each run repeats exactly, which also means I can change the seed and watch the
person's luck change. I ran P2 with seeds 101 to 110:

```text
seed 101: P2 Thin request completed 0 1 0m 1u none | rejected 1 0 6m 1u 5 lines
seed 102: P2 Thin request completed 0 1 0m 1u none | rejected 1 0 6m 1u 5 lines
seed 103: P2 Thin request completed 0 1 0m 1u none | rejected 1 0 6m 1u 5 lines
seed 104: P2 Thin request completed 0 1 0m 1u none | rejected 1 0 6m 1u 5 lines
seed 105: P2 Thin request completed 0 1 0m 1u none | rejected 1 0 6m 1u 5 lines
seed 106: P2 Thin request completed 0 1 0m 1u none | completed 0 1 6m 1u 6 lines
seed 107: P2 Thin request completed 0 1 0m 1u none | rejected 1 0 6m 1u 5 lines
seed 108: P2 Thin request completed 0 1 0m 1u none | rejected 1 0 6m 1u 5 lines
seed 109: P2 Thin request completed 0 1 0m 1u none | rejected 1 0 6m 1u 5 lines
seed 110: P2 Thin request completed 0 1 0m 1u none | rejected 1 0 6m 1u 5 lines
```

On seed 106 the person approved the bad draft, and it escaped. Ten runs is far too few to measure anything, and
the 85 percent is made up anyway. The point is the shape: a human approval step lowers the risk; it does not
remove it. A person who reviews six minutes at a time, all day, will sometimes say yes to the wrong thing. That
is why the lab puts rules in front of the person where a rule can do the job, and keeps the person for the calls
a rule cannot make.

## What no guardrail fixes

Scenario F3-hard is a sensor feed that goes down and never comes back. Both setups fail. The difference is how.

The unsupervised agent has no retry, so it fails at once and leaves no record. The governed workflow tries four
times with growing waits, then stops with an error instead of guessing at the missing readings, and its audit log
shows exactly what it tried. Same outcome, the inspection is not done, but one of them tells you why and the
other does not.

That is a quieter benefit than catching a fire hazard, and an important one. When something fails, the first
question is always "what happened?" A record answers it. No record means someone reconstructs the night from
guesses.

## What the governed side cost

Across the five inspection scenarios, the governed workflow spent 3 simulated person-minutes, the safety
sign-off in F2, against 0 for the unsupervised agent. In the four proposal scenarios from the first post it was
24 minutes against 0. Both are tiny next to doing the jobs by hand: 225 and 480 person-minutes in the lab's
assumptions.

So the trade looks like this. Guardrails add a little human time and some extra steps. In return you get fewer
escapes, failures that stop instead of guessing, and a record of every decision. They do not get you to zero
escapes, and anyone who says they do is not showing you seed 106.

## Try it

The lab is public at
[github.com/dapperAuteur/witus-guardrail-lab](https://github.com/dapperAuteur/witus-guardrail-lab). After
`uv sync`:

```bash
uv run lab compare facility-inspection --all
uv run lab compare facility-inspection F2 --model strong
uv run lab compare proposal-response P2 --seed 106
```

Or start the web pages with `uv run lab web` and use the Compare page. The [previous post](/blog/two-guardrails-one-crash)
walks through the crash scenario, F4, in detail.
