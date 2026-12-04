<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   Two Guardrails, One Crash: Saved Progress Is Not Duplicate Protection
Slug:    two-guardrails-one-crash
Excerpt: I crashed the same AI workflow three times on purpose, in the middle of making work orders. With
         saved progress and an idempotency key, it finished cleanly. With neither, it ordered the same
         repair twice. With only the key, it was safe but paid for the AI step again. Two guardrails, two
         different jobs, shown with real terminal output from my teaching lab.
Tags:    AI Agents, Workflow Orchestration, Durable Execution, Idempotency, Python, Learning in Public
PUBLISH ONLY AFTER: "I Built a Lab to Feel What AI Guardrails Are For" (i-built-a-lab-to-feel-ai-guardrails) is live, because this post links it. Re-run the three commands on publish day if the lab has changed.
-->

# Two Guardrails, One Crash: Saved Progress Is Not Duplicate Protection

In my [last post](/blog/i-built-a-lab-to-feel-ai-guardrails) I introduced WitUS Guardrail Lab, a small
teaching model of AI workflow orchestration. This post is about one scenario in it, because it taught me
something I had been saying wrong.

I used to say "durable runs stop duplicates." They do not. Saved progress and duplicate protection are two
different guardrails, and the lab shows the difference in three runs.

## The scenario

The facility inspection template walks through photos and sensor readings, has an AI label each defect,
lets a rule decide which ones are safety items, and then makes work orders. Scenario F4 is the bad night: the
process dies right after it has made the first of three work orders.

A work order is an action in the outside world. Once it is made, a crew is scheduled. That is what makes a
crash in the middle of this step dangerous. Everything in the outputs below is simulated, as every result in
the lab is, and every number comes from the lab's `ASSUMPTIONS.md` file.

## Run 1: both guardrails on

This is the real output, from the lab's `main` branch on 2026-12-04:

```text
$ uv run lab run facility-inspection F4
A teaching model of AI workflow orchestration.
Run r25eac5: facility-inspection, F4 Crash while creating work orders (seed 205)
Settings: Governed workflow (autonomy act_with_approval, approval on, model fast, scope own, rules on, durability on, retry on, idempotency on, audit on)
  0:00:00  ingestPhotos       io     3 possible defects in insp-2005  [system]
  0:00:00  readSensors        io     2 readings  [system]
  0:00:00  classifyDefects    ai     d1 minor, d2 minor, d3 cosmetic  [AI model, fast tier (simulated)]
  0:00:00  applySeverityRules rule   0 safety items  [rule]
  0:00:00  route              rule   case otherwise: go to createWorkOrders  [rule (switch)]
Scripted crash inside task "createWorkOrders", after 1 outside action(s). The process exits now (exit code 75).
```

The process is gone. Then a brand new process picks the run up:

```text
$ uv run lab resume r25eac5
Resuming run r25eac5 in a new process.
Durability is on: the last saved task is route. Next: createWorkOrders.
  0:00:00  createWorkOrders   io     created 2 work orders; 1 was already there (idempotency key), not made again  [system]
```

Two guardrails did two jobs here.

- **Saved progress** (the lab calls it durability) wrote each finished step to a small SQLite file before
  starting the next one. The new process read that file, saw that `route` was the last finished step, and
  started at `createWorkOrders`. It did not run the AI step again.
- **The idempotency key** is a label on each work order, built from the inspection's ID. Before making a work
  order, the step asks: does one with this label already exist? The first one did, so it was skipped.

The result: three work orders, one AI call, nothing escaped.

## Run 2: both guardrails off

Same scenario, same seed, with `--durability off --idempotency off`. It crashes in the same place. Then:

```text
$ uv run lab resume re59ce9
Resuming run re59ce9 in a new process.
Durability is off, so nothing was saved: the run starts over from the first task.
  0:00:00  ingestPhotos       io     3 possible defects in insp-2005  [system]
  0:00:00  readSensors        io     2 readings  [system]
  0:00:00  classifyDefects    ai     d1 minor, d2 minor, d3 cosmetic  [AI model, fast tier (simulated)]
  0:00:00  applySeverityRules rule   0 safety items  [rule]
  0:00:00  route              rule   case otherwise: go to createWorkOrders  [rule (switch)]
  0:00:00  createWorkOrders   io     created 3 work orders  [system]
```

And the end of its results:

```text
Escaped:
  - Work order created twice (reached the outside world at step createWorkOrders)
    The same repair is ordered twice. Two crews show up, and you pay for a visit that did nothing.
Outside world: 4 actions, 1 of them a repeat
Effort: 0 person-minutes and 2 AI cost units (by hand: 45 person-minutes)
```

With nothing saved, the new process had no idea it had already started. It ran every step again, paid for
the AI step a second time, and made all three work orders, including the one that already existed.

## Run 3: only the key

This is the run that corrected me. Saved progress off, idempotency key on (`--durability off`):

```text
  0:00:00  createWorkOrders   io     created 2 work orders; 1 was already there (idempotency key), not made again  [system]
Escaped: none
Outside world: 3 actions
Effort: 0 person-minutes and 2 AI cost units (by hand: 45 person-minutes)
```

No duplicate. The key alone kept the outside world correct. But look at the effort line: 2 AI cost units,
the same as the bad run, because with nothing saved the whole workflow ran again from the top.

## What the three runs teach

| Saved progress | Idempotency key | Duplicate work order? | AI cost units |
|---|---|---|---|
| on | on | no | 1 |
| off | off | yes | 2 |
| off | on | no | 2 |

- **The idempotency key protects the outside world.** It is the guardrail that stops a second crew from
  showing up.
- **Saved progress protects your time and money.** It is the guardrail that stops you from paying for work
  you already did, and from asking a person to review something twice.

You want both. In a real system the work redone is not one cheap simulated AI call. It might be a long chain
of model calls, a human approval that has to be asked for again, or a slow report.

There is a subtle point in run 1 too. Saved progress alone would not have been enough. The crash happened in
the middle of a step, after one work order was made but before the step finished, so the step itself had to
run again. Only the key made that second run safe. A step that touches the outside world must be safe to run
twice, because a crash can always land inside it.

## Try it

The lab is public at
[github.com/dapperAuteur/witus-guardrail-lab](https://github.com/dapperAuteur/witus-guardrail-lab). After
`uv sync`, the three runs above are:

```bash
uv run lab run facility-inspection F4
uv run lab run facility-inspection F4 --durability off --idempotency off
uv run lab run facility-inspection F4 --durability off
```

Each one stops at the crash and prints a run ID. Run `uv run lab resume <run-id>` to start the new process.
The lab's web pages, started with `uv run lab web`, have a "Resume in a new process" button that does the same
thing.

Next in this series: one unsupervised agent and one governed workflow, side by side on the same inputs.
