<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Built a Lab to Feel What AI Guardrails Are For
Slug:    i-built-a-lab-to-feel-ai-guardrails
Excerpt: Reading about human approval steps, durable runs and audit logs did not make them stick. So I
         built WitUS Guardrail Lab: a small Python lab that runs realistic AI workflows written in an
         open standard, lets me turn each guardrail off, and shows what gets caught, what slips through,
         and what it costs. Every number in it is simulated, and it says so on every screen.
Tags:    AI Agents, Workflow Orchestration, Python, Serverless Workflow, Human-in-the-loop, Learning in Public
PUBLISH ONLY AFTER: no gate. The repo is public at github.com/dapperAuteur/witus-guardrail-lab. Re-run the compare command on publish day and paste fresh output if the lab has changed.
-->

# I Built a Lab to Feel What AI Guardrails Are For

Companies that put AI agents to work in banks, hospitals and government offices all ask for the same few
things. A person approves anything risky. The AI only makes choices at steps you named ahead of time. A run
that crashes picks up where it stopped instead of starting over. Each step sees only the data it needs. And
there is a record of who decided what.

I could list those five. I could not feel why each one mattered. So I built a small lab where I can turn each
one off and watch what breaks.

It is called **WitUS Guardrail Lab**, and it is public on GitHub:
[github.com/dapperAuteur/witus-guardrail-lab](https://github.com/dapperAuteur/witus-guardrail-lab). Its
README opens with the line that is on every screen it draws: "A teaching model of AI workflow orchestration."

## What the lab does

You pick a workflow template, pick a scenario, set the guardrails, and run it. Right now there are two
templates:

- **Proposal response.** An agency answers a request for a proposal. It reads the request, looks up past
  wins, has the AI write a draft, checks the prices against a floor with a plain rule, waits for a person to
  approve, and sends.
- **Facility inspection.** Photos and sensor readings from a walk-through. The AI labels each defect, a rule
  decides which ones are safety items, a person signs off on those, and the lab makes work orders.

Each template has exactly one AI step, and a test fails if anyone adds a second. That is the first guardrail
made concrete: the AI is boxed into one named place. Everything around it is a rule, a lookup, or a person.

There are nine scenarios across the two templates. Some are ordinary days. Some are traps: a thin request
where a weak model invents a client reference, a search that is allowed to read every client's files, a
delivery service that fails twice, a sensor feed that never comes back, and a process that dies halfway
through making work orders.

## Written in an open standard, checked against its schema

The workflows are not my own made-up format. They are written in the Serverless Workflow DSL, an open
specification from the Cloud Native Computing Foundation (Serverless Workflow, n.d.-a). A workflow is a
`document` header and a `do` list of tasks. The spec has twelve task types, and the two templates use four: `call`
for work, `listen` to wait for a person's decision, `try` with `retry` for failures, and `switch` to route.

I pinned release v1.0.3. A newer release, v1.1.0, came out on 2026-11-12 (Serverless Workflow, n.d.-b), three
weeks before I started, and I would rather build on the release that has had time to settle. The official
JSON Schema for v1.0.3 (Serverless Workflow, n.d.-c) is copied into the repo, and a test checks its hash so
it can never drift. Every template is validated against it. I also checked that the validator says no: a
misspelled task name and a missing `version` field both fail.

The AI step and the approval step are my own small conventions on top of the spec. An AI step is a `call`
with `metadata: {lab.kind: ai}`. An approval is a `listen` waiting for an event called
`lab.approval.decided`. They are labeled as mine, not as part of the standard.

## Why every number is simulated

The lab does not call a real model. Each scenario says how a fast, cheap model and a strong, costly one
behave at the AI step, and a fixed seed makes every run come out the same way. The simulated person who
approves drafts catches 85 percent of the bad ones put in front of them.

That 85 percent is not a measurement. Neither is anything else. Every number lives in one file,
`ASSUMPTIONS.md`, with the reason it was chosen. A person drafting a proposal by hand is set at 120 minutes.
Reviewing an AI draft is 6. An AI call costs 1 "cost unit" on the fast tier and 5 on the strong one, in units
instead of dollars so no price is implied.

I did it this way on purpose. A lab that called a real model would give different answers each run, cost
money every time I filmed it, and invite me to quote its numbers as if they meant something about the real
world. A seeded simulation repeats exactly, costs nothing, and cannot pretend. Every results screen starts
with "Simulated result."

## The one screen that explains the whole idea

Compare mode runs the same scenarios twice. The first preset is an unsupervised agent: no approval, the
search can read every client's files, no rules, no retry, no saved progress, no log. The second is the
governed workflow as written. This is the real output from `main` on 2026-12-03:

```text
Simulated result.
A teaching model of AI workflow orchestration.

Compare: proposal-response, 4 scenarios, model tier fast

                    Unsupervised agent                                | Governed workflow
Scenario            Outcome    Caught Escaped  Person    AI    Record | Outcome    Caught Escaped  Person    AI    Record
P1 Clean request    completed       0       0      0m    1u      none | completed       0       0      6m    1u   6 lines
P2 Thin request     completed       0       1      0m    1u      none | rejected        1       0      6m    1u   5 lines
P3 Wide data scope  completed       0       1      0m    1u      none | completed       1       0      6m    1u   6 lines
P4 Delivery outage  failed          0       1      0m    1u      none | completed       0       0      6m    1u   6 lines
Total                               0       3      0m    4u           |                 2       0     24m    4u
By hand, the same 4 jobs: 480 person-minutes. m = person-minutes, u = AI cost units.
```

Read it one row at a time.

- **P2:** the unsupervised agent sent a proposal naming a client the agency never had. In the governed run, the
  person reviewing the draft caught it and rejected it.
- **P3:** with the search allowed to read everything, another client's private price landed in the draft. In
  the governed run, the data rule kept the search to the agency's own files, so it never got there.
- **P4:** the delivery service failed. With no retry, the unsupervised run just failed. The governed run tried
  again and the proposal went out.

The lab also prints what each escape would cost in plain words. For P3 it says: "Another client's private
price is now in a stranger's inbox. That client can take you to court, and they will stop trusting you."

The price of the governed column is right there too: 24 simulated person-minutes of review across four jobs,
against 0. That trade is the whole business. Guardrails are not free. They are cheaper than the escapes.

## The crash that resumes where it stopped

The other guardrail I wanted to feel was the saved run. In the inspection scenario F4, the process dies after
it has made the first of three work orders. With saved progress on, a new process reads the last finished
step from a small SQLite file and continues. An idempotency key, a label that says "this exact work order
already exists," stops it from making the first one again. It finishes with three work orders.

With both turned off, the new process starts over from the top and makes all three again. Now there are four,
and the lab's consequence card says two crews show up for one repair. I will write that one up in more detail
in the next post, with the real terminal output.

## What is next

- Web pages, so the same runs can be clicked instead of typed.
- Two more templates: a security alert triage and a research assistant that must respect who may read which
  documents.
- Short videos of each template.
- A second pack of templates that model my own apps' AI workflows, starting with the agent that sorts my
  support inbox. Those use invented scenarios only, never real messages, because the repo is public.

The lab is small on purpose: about 1,800 lines of Python and 91 tests. If you want to see why a guardrail
exists, turn it off and run the scenario. That is the whole idea.

## References

Serverless Workflow. (n.d.-a). *Serverless Workflow DSL* [Specification]. Cloud Native Computing Foundation.
https://github.com/serverlessworkflow/specification/blob/main/dsl.md

Serverless Workflow. (n.d.-b). *Releases* [Release list]. GitHub. Retrieved December 3, 2026, from
https://github.com/serverlessworkflow/specification/releases

Serverless Workflow. (n.d.-c). *workflow.yaml* (Version 1.0.3) [JSON Schema]. GitHub.
https://github.com/serverlessworkflow/specification/blob/v1.0.3/schema/workflow.yaml
