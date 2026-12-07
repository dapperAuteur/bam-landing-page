<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Wrote a Rule for My AI Keys Before Reading the Vendor's Limits. It Lasted Until Evening.
Slug:    a-key-rule-before-reading-the-vendors-limits
Excerpt: One morning I asked for a separate API key for every app that calls one AI provider. By
         evening I had found my account allows only two keys, and the rule was gone. Why one shared
         key is now the rule, what it cost when that key's limit dropped to zero, and the two checks
         I now make before writing any rule about a vendor.
Tags:    AI Agents, API Keys, Rate Limits, Mistral, Operations, WitUS
-->

# I Wrote a Rule for My AI Keys Before Reading the Vendor's Limits. It Lasted Until Evening.

Several of my apps use Mistral, an AI provider, mostly to turn text into embeddings: lists of numbers that let an app find the help article or lesson closest to a question. Each app needs a Mistral API key, a secret string the provider uses to know who is calling. On November 9 I made a rule about those keys. That evening I took it back.

## The morning rule

It started with a task for Work.WitUS, my app for contractors. Its help-article sync had been failing against another provider's free-tier limit of 100 requests a minute, so on November 4 I asked whether it could use Mistral instead. The branch that moved it was ready. The task for me offered two ways to give the app a key. Reuse the key Learn.WitUS already had, piped from that app's environment file straight into the hosting project so the value never shows on screen. Or make a new key.

I said: "I'd like each Mistral tool to have its own keys."

The reasons were sound. With one shared key, a burst of indexing in one app can use up another app's budget. Rotating the key, which means replacing it with a new one, breaks every app at once unless every copy is updated. And the provider's console can't separate one app's calls from another's. Claude wrote the rule into its memory notes: every app that calls Mistral gets its own key, named after the app, and the same goes for other vendors by default.

## The evening reversal

By evening I had found that my Mistral account would let me create only two API keys. I wrote my answer next to the step in my checklist: "mistral only allows 2 api keys, keep 1 key for all work."

So the rule flipped. One Mistral key is shared by every app. It goes into each hosting project by piping it from Learn.WitUS's production environment file, never by pasting. The second key stays unused, so I can rotate without a gap: make the new key in the free slot, update every place the old one lives, then delete the old one.

Part of the morning's reasoning had been wrong anyway. The task for Work.WitUS had already noted that Mistral's rate limits were shared by every key, so separate keys would never have given separate budgets. Mistral's documentation, as I read it on December 7, puts it even more broadly: "Rate limits apply at the Organization level and are shared across all Workspaces and API keys in that Organization" (Mistral AI, n.d.). One key or two, the apps draw from one pool.

The per-app rule would have cost a key slot per app for a benefit the vendor does not offer. I wrote it from a sound general principle without reading the one page that decides whether the principle applies.

## What sharing cost

The shared key worked. On November 13 the Work.WitUS sync buttons ran clean: 107 help articles embedded, 0 failed.

Then on December 1, a one-line test call with the shared key came back with an HTTP 429 (too many requests), and the response headers said `x-ratelimit-limit-req-minute: 0`. Not a busy limit. A limit of zero. My best guess is a plan or billing state on the provider's side, not heavy use, and finding out which is my task in the Mistral console. As I write this, that task is still open.

Two days later an inventory of every place my code calls an AI model counted what depends on that key: 14 steps across four apps, counting the provider each step uses by default. Four in Learn.WitUS, seven in Work.WitUS, one in FlashLearnAI, two in Tour Manager OS. Course chat, help search, union document uploads, index rebuilds. None of them has a second provider to fall back to. The embedding steps can't switch quickly either, because the stored embeddings were made by Mistral's model and a different model's numbers would not match them.

Would per-app keys have helped here? Probably not. If the limit belongs to the account, as Mistral's page says, every key would read the same zero. The shared key did not cause the outage. It did make the outage easy to see: one test call showed the state of all 14 steps at once.

## Where a shared key lives

A shared key turns one rotation into many edits. The places I can point to:

- Learn.WitUS's production environment file on my laptop, the copy the others are piped from.
- The Work.WitUS hosting project, set by piping from that file.
- The hosting projects of Learn.WitUS, FlashLearnAI and Tour Manager OS, the other apps whose code reads the key.
- The local environment file of my triage agent, and a Python version of that agent, which got its own copy.
- The code of four apps reads the same setting name, `MISTRAL_API_KEY`, which helps. One name is one search.

A list like that is only useful if it is written down before the rotation, not pieced together during it, with the command for each place beside it.

## What I check now before writing a rule about a vendor

- **Read the vendor's limits page and console first.** How many keys, how many projects or workspaces, and where the rate limit actually applies: per key, per project, or per account. A rule that assumes the wrong level is a rule I will reverse.
- **Ask what the rule buys.** Separate keys buy separate revocation and, at some vendors, separate usage numbers. They do not buy separate budgets when the budget is pooled above them.
- **Keep one key slot free.** With my account capped at two, the second key is the rotation plan.
- **Write down every place the key lives.** Environment files, hosting projects, CI secrets, side projects that got a copy.
- **Count what stops when the key stops.** If the answer is 14 steps with no fallback, that is a single point of failure, whatever the number of keys.

The morning rule was a good default from other vendors. It was wrong for this one. The vendor's limits page would have shown me in two minutes that separate keys don't buy separate budgets, and its console would have shown me the two-key cap.

## References

Mistral AI. (n.d.). *Manage Workspace usage and limits*. Mistral documentation. Retrieved December 7, 2026, from https://docs.mistral.ai/admin/workspaces/usage-limits
