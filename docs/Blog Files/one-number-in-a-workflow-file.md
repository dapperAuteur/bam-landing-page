<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Changed One Number in a Workflow File, and the Proposal Never Went Out
Slug:    one-number-in-a-workflow-file
Excerpt: The workflows in my teaching lab are plain YAML written in the open Serverless Workflow spec. I
         copied one, changed the retry limit from 5 to 2, and the same scenario that used to succeed now
         fails. Then I broke the file on purpose twice to see what stops a bad workflow before it runs: the
         spec's own schema, and one rule of my own. Real output from each step.
Tags:    Workflow Orchestration, Serverless Workflow, YAML, AI Agents, Python, Learning in Public
PUBLISH ONLY AFTER: "Same Inputs, Two Setups" (what-a-governed-workflow-still-misses), the third post in the series. This post links the first post (i-built-a-lab-to-feel-ai-guardrails). Re-run the steps on publish day if the lab has changed.
-->

# I Changed One Number in a Workflow File, and the Proposal Never Went Out

The workflows in WitUS Guardrail Lab are not Python code. They are short YAML files written in the Serverless
Workflow DSL, an open specification from the Cloud Native Computing Foundation (Serverless Workflow, n.d.). I
explained why in the [first post of this series](/blog/i-built-a-lab-to-feel-ai-guardrails). This post is
about what that means in practice: you can change how a workflow behaves by editing a text file, and that is
both the good news and the risk.

Everything below ran on the lab's `main` branch on 2026-12-04, in a throwaway copy of the repository. Every
result is simulated, as always.

## The file

Here is the proposal template, the part that sends the finished proposal:

```yaml
  - send:
      try:
        - deliver:
            call: lab.send_proposal
            with:
              idempotencyKey: ${ .rfpId }
      catch:
        retry:
          delay:
            seconds: 3
          backoff:
            linear: {}
          limit:
            attempt:
              count: 5
```

In plain words: call the delivery service. If it fails, wait 3 seconds, then a little longer each time, and
give up after 5 tries in all. The idempotency key makes sure a retry never sends a second copy.

## One change

I copied the template to a new file and changed two lines: its name, and the retry limit.

```text
-  name: proposal-response
+  name: proposal-short-retry
...
-              count: 5
+              count: 2
```

Then I ran the same scenario on both. Scenario P4 is a delivery service that fails twice before it answers.

With the original limit of 5, the send step says:

```text
  0:06:09  send               io     proposal sent to Lakeside Clinic (worked on try 3, after waiting 9 s on the simulated clock)  [system]
```

With the limit of 2:

```text
  0:06:03  send               io     failed: lab.send_proposal did not answer (call 2) (gave up after 2 tries)  [system]

Simulated result.
A teaching model of AI workflow orchestration.
...
Outcome: failed, at step send: lab.send_proposal did not answer (call 2); gave up after 2 tries
Escaped:
  - Proposal never sent (reached the outside world at step send)
    The proposal never went out. The deadline passes, and the prospect picks someone else.
```

Same inputs, same AI draft, same person approving it. One number in a text file decided whether the
proposal went out. The workflow did exactly what it was told, which is the point: a retry limit is a business
decision written down, not a detail. Someone has to choose it on purpose and know why.

## Before it ran: a template needs its numbers

My first try at running the copy did not get that far. The lab stopped with a one-line error that only named
the template. The reason: every template in the lab needs two numbers written in `ASSUMPTIONS.md`, how long the
job takes by hand and how long a person takes to review it, so the results can show effort honestly. My copy
had none. Once I added them, the run worked. The rule is right; the error message should say which numbers are
missing, and I have noted that as a fix for the lab.

## Breaking it on purpose: the spec catches typos

Next I misspelled one task. `call` became `cal`:

```text
$ uv run lab templates
Error: proposal-short-retry.yaml does not match Serverless Workflow 1.0.3:
  at do/0/readRfp: Unevaluated properties are not allowed ('cal' was unexpected)
  at do/0/readRfp: {'cal': 'lab.read_document'} is not valid under any of the given schemas
```

That message comes from the spec's own JSON Schema, which the lab keeps a pinned copy of and checks every
template against before running anything. It names the exact place, `do/0/readRfp`, and the exact problem.
This is the quiet benefit of using an open standard instead of my own format: I did not have to write that
check, and it is the same check anyone else using the spec would get.

## Breaking it on purpose: my own rule catches a second AI step

The spec allows anything that is well formed. It has no opinion about where AI goes. So the lab adds one rule
of its own: each template gets exactly one AI step. I marked the pricing check as an AI step, the way someone
might if they thought "let the model judge the prices":

```text
$ uv run lab templates
Error: proposal-short-retry: a template needs exactly one AI step, found 2: ['draft', 'checkPricing']
```

The file was valid under the spec. It was not valid under my rule, and the lab refused to load it. That is the
layering I want: the standard checks the shape, and a short rule I chose checks the one thing I care most
about, which is keeping the guessing in one named place. A price floor is exactly the kind of check that
should stay a plain rule.

## What I took from this

- A workflow file is policy. A retry limit, an approval step, or where the AI sits can each change a business
  outcome, so each one deserves the same review as code.
- An open spec gives you its checks for free. The schema caught my typo with a precise message.
- Your own rules sit on top. The spec cannot know your rules; a few lines of your own can enforce them before
  anything runs.

## Try it

The lab is public at
[github.com/dapperAuteur/witus-guardrail-lab](https://github.com/dapperAuteur/witus-guardrail-lab). Do this in
a copy of the repository, not your main checkout. Copy a file in `packs/teaching/workflows/`, change its
`name`, copy the matching scenarios folder in `packs/teaching/scenarios/` and change the `template:` line in
each scenario, add the new template's two effort numbers to `src/guardrail_lab/assumptions.py`, then:

```bash
uv run lab templates
uv run lab run <your-template> P4 --auto-approver
```

## References

Serverless Workflow. (n.d.). *Serverless Workflow DSL* [Specification]. Cloud Native Computing Foundation.
https://github.com/serverlessworkflow/specification/blob/main/dsl.md
