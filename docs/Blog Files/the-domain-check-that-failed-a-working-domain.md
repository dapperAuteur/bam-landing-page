<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   My Domain Check Failed a Domain That Worked
Slug:    the-domain-check-that-failed-a-working-domain
Excerpt: My course platform shipped a button that told a school whether its custom domain was set
         up right. It compared the DNS answer to one hard-coded address, and it called a working
         domain wrong. The fix took 39 minutes. The rule I wrote that same day covers every value
         another system owns.
Tags:    DNS, Vercel, Verification, AI Agents, Learn.WitUS, WitUS
-->

# My Domain Check Failed a Domain That Worked

Learn.WitUS is my course platform. Schools run on it under their own names, and a school can point its own domain at the platform. To do that, the school's admin adds a record at their DNS provider. It is an easy step to get wrong, and hard to tell when you got it right.

So on June 30 my agent built a button for them.

## The check

The commit landed at 11:02 UTC. On the domains admin page, each domain got a "Check DNS" button. It showed the exact record to add, and a live status: "Live" when the domain resolved correctly, "Not set up yet" with details when it did not.

The rule inside was simple. A subdomain should have a CNAME pointing at `cname.vercel-dns.com`. An apex domain, the bare `example.com` kind, should have an A record pointing at one IP address: `76.76.21.21`. The code looked up the domain's A records and asked one question: is `76.76.21.21` in the list? If not, it reported where the domain did point, with "(expected 76.76.21.21)" after it.

That address is a Vercel default, and the commit labeled it one. But the check did not treat it as a default. It treated it as the answer.

## What it got wrong

It failed bettervice.club, one of my own domains.

That domain worked. It was set up on Vercel with a CNAME, and it served the site. The check never asked whether the site loaded. It asked whether the DNS answer matched the number in the code, and for this setup it did not. So the check called a working configuration incorrect.

A false negative is worse than no check at all. A school admin who sees "not set up" on a domain that works does the reasonable thing: they change it. The check would have talked a person out of a correct setup and into a guess.

## The fix, 39 minutes later

The fix commit landed at 11:41 UTC. Its message says the old check "asserted an exact A record (76.76.21.21) and called a working Vercel CNAME setup 'incorrect'" on apex domains.

Three things changed.

**It tests behavior first.** The check now sends a request to `https://<domain>/` with a four-second timeout. If the domain answers with any status under 500, it is live. That is true for an A record or a CNAME, and the check does not care which one the admin chose. The code comment says it plainly: "we don't care which the admin chose."

**DNS detail is only the fallback.** If the domain does not answer yet, the check reads the A and CNAME records and reports what it finds, so the admin has something to debug with: where the domain resolves now, and that it is not the app yet because DNS may still be propagating.

**The default is labeled as a default.** For an apex domain the page now shows both options, the A record and the CNAME. The code comment calls them "the common Vercel defaults." The page tells the admin to "use whatever your host (e.g. Vercel) shows for this domain." The address still lives in the code as a fallback a deployment can override with an environment variable, as it did from the start, but now it is labeled as a default and nobody is told it is the only right answer.

The same commit added click-to-copy on every value, because typing an IP address by hand is its own source of errors.

## The rule

I wrote the rule into my main rules file, the one every repo's rules point back to. At 12:03 UTC the platform's `CLAUDE.md` got a copy, and the main file's version was committed at 13:29. I call it the authoritative-values rule. It covers any value an outside system owns: DNS and the registrar, a host like Vercel, a third-party API, or another app in my own ecosystem (its URLs, routes, IDs, environment variable names and database schema).

It has four parts:

1. **Read the value from the system that owns it.** Its API, its config, its dashboard, or the real data. For one of my other apps, confirm it against that app's code, not against what seems likely.
2. **If you ship a fallback, label it as one,** in the interface and in a code comment, and point to the real source.
3. **Verify by behavior, not by matching a guess.** "Does the domain serve the site?" instead of "does it equal `76.76.21.21`?"
4. **When unsure, flag it or ask.** Never assert it.

The rule's own summary of why: "Guessed external values that look authoritative are worse than no value: they actively mislead."

## Part one, nine days later

The fix still showed generic records. The rule's first part asks for more: read the value from the owner.

On July 9 the platform started doing that. When a school adds its own domain, the platform registers it with the Vercel project through Vercel's Domains API, then asks Vercel to verify it and reads back Vercel's own answer: whether Vercel has accepted the domain for the project, and the exact verification records Vercel wants added. The generic records remain only as the fallback when the Vercel token or project is not configured. The records to add now come from the system that serves the domain, not from my code.

## Why this matters more with agents

An AI agent writes a hard-coded default with the same confidence as everything else. `76.76.21.21` was not a wild guess. It is a real Vercel default. That is the trap. A value that is right in the common case looks authoritative, so nobody asks where it came from.

The rule names other apps in my own ecosystem on purpose. My apps call each other: one signs users in for the rest, one receives the others' webhooks, several share conventions for addresses and environment variable names. An agent working in one repo can easily assume the shape of another.

And the rule is not only for agents. Since June I have broken it myself at least twice. Once I told my assistant that two of my apps no longer shared a database, without checking, and its helpers copied my sentence into rules and guides across both apps. Once I told an agent a sign-in callback address was already registered correctly. The agent checked the registry instead of believing me, and the registry had a different address. Both times the value belonged to another system, and both times the fix was to read it there.

## If you run many projects with AI agents

- **Ask "who owns this value?"** before any IP address, URL, ID or schema goes into code.
- **Test what the user cares about.** A domain check should ask whether the site loads. A sign-in check should ask whether sign-in works.
- **Write "fallback" next to every fallback,** in the code and on the screen. An unlabeled default reads as a fact.
- **Treat a false negative as a bug, not a warning.** A check that fails a working setup teaches people to undo good work, or to ignore the check.
- **Put the rule where the agents read it,** the same day you find the problem. Mine was in the platform's rules file 22 minutes after the fix.
- **Hold yourself to it.** The owner's word is a guess too until someone reads the value from the system that owns it.
