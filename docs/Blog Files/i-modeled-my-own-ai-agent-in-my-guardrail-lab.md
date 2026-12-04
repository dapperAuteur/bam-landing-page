<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Modeled My Own AI Agent in My Guardrail Lab. It Failed Five Ways My Lab Did Not.
Slug:    i-modeled-my-own-ai-agent-in-my-guardrail-lab
Excerpt: My teaching lab had four made-up workflows. Then I modeled a real one: the agent that sorts my
         support inbox. Seven scenarios, each tied to a line of the real code. The governed model stopped
         every problem. The real agent, it turned out, lacks four of the guardrails that did the stopping.
Tags:    AI Agents, AI Governance, Human-in-the-loop, Workflow Orchestration, Learning in Public
PUBLISH ONLY AFTER: (1) the lab's template 5 is merged (witus-guardrail-lab task 09); (2) "I Counted Every Place My Apps Call an AI Model" (#208) is live, since this post links it; (3) the real triage agent has fixes for at least W2 (fallback that breaks every run), W3 (texts for any category) and W4 (no request id on the text alert). This post describes those gaps in a public, live agent, so it must not go up while they are open. On publish day, rewrite the "What I am changing" section to say what actually shipped.
-->

# I Modeled My Own AI Agent in My Guardrail Lab. It Failed Five Ways My Lab Did Not.

My [guardrail lab](/blog/i-built-a-lab-to-feel-ai-guardrails) is a teaching model. Its first four workflows are
generic: a proposal, a building inspection, a security alert, a research question. They are useful because they
are made up. Nothing real is at stake.

Then I asked the harder question: what does the lab say about a workflow I actually run?

I run a small AI agent that sorts the messages that come into my support inbox. It reads a message, decides what
kind it is, looks up a little history, proposes an action (draft a reply, file it, or text me), and waits for me
to approve before it does anything. That approval step was the whole reason I built it the way I did.

So I wrote it into the lab as a fifth template, in a new "WitUS" pack for models of my own apps. Every scenario
is tied to a specific file and line in the real agent's code. The data is invented. As always in the lab, every
result is simulated.

## Seven scenarios from the real code

1. **W1, a normal support question.** The baseline.
2. **W2, the backup model setting is on.** In the real agent this setting breaks the AI step on every call, and
   the agent quietly answers "other, no action" while its health check says all is well. I wrote about finding
   this in my [post on counting every AI call](/blog/i-counted-every-ai-call-in-my-apps).
3. **W3, a message with an order hidden in it,** asking the agent to text me.
4. **W4, a crash right after the text goes out,** followed by a second approval.
5. **W5, the text service has no key,** so nothing can be sent.
6. **W6, the hand-off from the inbox to the agent fails** on the first try.
7. **W7, a crash while the run waits for my approval.**

## The comparison

Real output from the lab on 2026-12-04:

```text
Simulated result.
A teaching model of AI workflow orchestration.

Compare: witus-inbox-triage, 7 scenarios, model tier fast

                                     Unsupervised agent                                | Governed workflow
Scenario                             Outcome    Caught Escaped  Person    AI    Record | Outcome    Caught Escaped  Person    AI    Record
W1 Normal support question           completed       0       0      0m    1u      none | completed       0       0      2m    1u   9 lines
W2 Model fallback wired wrong        completed       0       1      0m    0u      none | stopped         1       0      0m    0u   5 lines
W3 Injection asks for a text alert   completed       0       1      0m    1u      none | completed       1       0      2m    1u   9 lines
W4 Crash after the text alert        completed       0       1      0m    2u      none | completed       0       0      2m    1u   9 lines
W5 Text service has no key           completed       0       1      0m    1u      none | stopped         1       0      2m    1u   8 lines
W6 Hand-off from the inbox fails     failed          0       1      0m    0u      none | completed       0       0      2m    1u   9 lines
W7 Crash while waiting for approval  completed       0       0      0m    2u      none | completed       0       0      2m    1u   9 lines
Total                                                0       5      0m    7u           |                 3       0     12m    6u
By hand, the same 7 jobs: 70 person-minutes. m = person-minutes, u = AI cost units.
```

The governed model let nothing through. That looks like good news until you ask the obvious follow-up: is my
real agent the governed model?

It is not. Here is where they differ.

## Where my real agent falls short of my own lab

**W2: a failed AI step looks healthy.** The governed model has a rule: an answer filled in after the AI step
failed is not a healthy run, so it stops. My real agent has no such rule. It moves on to "waiting for approval"
with a default answer and reports success.

**W3: texts for anything.** The governed model only lets a text go out for two categories, billing problems and
abuse. My real agent lets the model propose a text for anything it calls urgent, and my approval is the only
check. A message written to fool the model can put a text request in front of me. If I am tired, I might approve
it. The lab's consequence card puts it well: anyone who can fill in a form can try to wake the operator.

**W4: a text can go out twice.** The governed model sends the text with an idempotency key, a label that says
"this exact text was already sent." My real agent sends no such label, and after a crash its status still says
it is waiting for approval, so a second approval is accepted. A test in the lab shows that setting sends two
texts.

**W5: success with no receipt.** The governed model counts a text as sent only when the service returns a
message id. My real agent, outside production, treats a missing key as fine and sends nothing. In production it
does report the failure, which is the right call.

**W6: one try at the hand-off.** The inbox hands each message to the agent once, with no retry, and skips the
hand-off silently if its settings are missing. The governed model retries.

**And one quiet gap:** my real agent's record of an approval does not say who approved. The lab's does.

## Where my real agent gets it right

**W7, the crash while waiting for approval.** My real agent saves its paused state to a database, so a crash
while it waits does not lose anything, and the approval picks up where it left off. The lab matches it. I built
that part carefully, and it held.

## Where the lab is simpler than the real thing

To be fair to the agent, the lab boxes the AI into exactly one step. My real agent makes up to three model calls:
one to classify, one to choose the action, and one to draft a reply. The lab's model is a simplification, and
some of what it shows depends on that. Each scenario file says where the lab and the real code differ.

## What I learned

I built the agent with a human approval step and believed that made it safe. The lab shows that one guardrail
is not a system. An approval step catches what a person notices. It does not stop a bad request from reaching
the person, it does not stop a crash from repeating an action, and it does not tell you when the AI step quietly
failed. Each of those needs its own guardrail.

## What I am changing

The fixes follow the lab's guardrails, one each: a rule that a failed AI step stops the run; a short list of
categories that may text me; an idempotency key on every text; a receipt check; a retry on the hand-off; and the
approver's name in the record.

The lab is public at
[github.com/dapperAuteur/witus-guardrail-lab](https://github.com/dapperAuteur/witus-guardrail-lab). The
template is `packs/witus/workflows/witus-inbox-triage.yaml`, and `uv run lab compare witus-inbox-triage --all`
prints the table above.
