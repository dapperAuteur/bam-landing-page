<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Picked One Mailer. My Own Docs Kept Picking the Other.
Slug:    i-picked-one-mailer-my-docs-kept-picking-the-other
Excerpt: I chose Mailgun to send email for a new app. Its product spec, README and instructions
         file still said Resend, so the old choice kept coming back in later sessions. The rule I
         wrote, the one app I left on Resend on purpose, and what I found when I finally moved
         FlashLearnAI: the rule itself had been wrong about it.
Tags:    Email, Mailgun, AI Agents, Documentation, Developer Experience, FlashLearnAI, WitUS
PUBLISH ONLY AFTER: FlashLearnAI task 55 is closed (the December 8 reminder check is done and the
         five SMTP variables are deleted). Then update "Where it stands" with that result and with
         whether shared rules v13 has merged and been propagated.
-->

# I Picked One Mailer. My Own Docs Kept Picking the Other.

Most of my apps send email: sign-in codes, password resets, reminders, alerts. In the WitUS apps the sender is Mailgun. That was a decision. It did not stay decided on its own.

## A decision the documents did not hear about

Create.WitUS is a call board for creators. In mid-October I picked Mailgun as its mailer, the same one my WitUS Inbox app already used. The problem was that the app had been described in writing months earlier. Its product spec (the PRD), its README and its `CLAUDE.md`, the instructions file Claude reads at the start of every session, all named Resend.

One planning brief had a note that the spec's "Resend" was superseded. The other three files said nothing of the kind. So a new session would open the instructions file, read "Resend for transactional email," and do what it said. The mailer I had moved away from kept showing up again in later work.

An AI agent treats the files in front of it as the truth. It has no memory of the conversation where I changed my mind unless that change is written where it reads. A decision that lives only in chat is a decision the next session never hears.

On October 23 I said it plainly: "dont use resend, use mailgun. ensure we dont have this error again."

## The rule

Two things happened. Create.WitUS's four documents were fixed in one commit: the spec, the README, the brief and `CLAUDE.md` all now say Mailgun, and the instructions file and the brief name its settings, `MAILGUN_API_KEY` and `MAILGUN_DOMAIN`. And I added an Email rule to my shared rules, the block of house rules a script copies into the instructions file of every repository in the ecosystem. It became version 8 of that file.

The rule said every app sends through Mailgun. Never add Resend as a dependency. Never name it in a spec, a brief, a README, a `CLAUDE.md` or a prompt for a cloud session. And when a document in front of you says Resend, fix it in the same change, not later.

That last clause is the part that does the work. Stale documents don't fix themselves. Every session that reads one is a chance to correct it, and every session that walks past one leaves it there for the next session to obey.

The rule also listed two apps that still sent through Resend, FlashLearnAI and CentenarianOS, and said to move them the next time a session touched their email code.

## The one app I left on Resend

On December 5 I changed my mind about one of them. CentenarianOS sends from its own domain, not from witus.online, and I decided to keep it on Resend on purpose. My words at the time: "I'd like to use resend for this repo to show use of different tools in ecosystem."

I wanted the ecosystem to show more than one tool, and that is a fair reason. But an exception has to be written down as an exception, or the next session will "fix" it. So version 12 of the shared rules narrowed the rule: apps that send from witus.online use Mailgun, because Mailgun sends from that domain. CentenarianOS uses Resend, keep it there, and do not move it. Every other app, same as before. The propagation script wrote version 12 into all 26 repositories.

The rule now says what to do and also what not to undo. Without that line, an agent tidying up "inconsistent mailers" would have been following the old rule correctly and breaking my decision.

## Moving FlashLearnAI, and what the rule got wrong

On December 7 I asked Claude to move FlashLearnAI to Mailgun. The rule said FlashLearnAI "still sends through Resend." That turned out to be false.

The session read the code instead of the rule. Resend was listed in `package.json` and named in a few doc lines. Nothing imported it. It was a dead dependency. Sixteen files already sent through Mailgun, either importing its library directly or through a small helper built on it: sign-in codes, registration and verification, password resets, email changes, invitations and campaigns.

The real outlier was a file nobody had flagged, `lib/email/sendEmail.ts`. It sent three kinds of email (security alerts, study reminders and Cash App payment notices) over SMTP through a library called nodemailer. And on every single send, production included, it called `nodemailer.createTestAccount()`, a function that creates a throwaway account on a testing service. That call sat outside the function's `try` block, so if it failed, the whole send threw.

Reading the callers turned up one more. The daily study-reminder job called `sendEmail`, ignored what it returned, and added one to its "sent" count. `sendEmail` reports a failure by returning `{ success: false }` instead of throwing. So a failed reminder was counted as sent.

The branch, `fix/email-mailgun-only`, changes four things:

- `sendEmail` now sends through Mailgun's HTTP API with the same sender and domain settings as every other path. It never throws, because the Cash App route calls it without waiting for the result.
- The reminder job counts from the result, so a failure is counted as a failure.
- `resend`, `nodemailer` and nodemailer's type package are gone from `package.json`.
- The README, the docs README, `.env.sample` and the privacy policy say Mailgun only. The privacy policy had listed "Mailgun/Resend" as an email provider.

It also adds a guard test. It fails if `package.json` lists any of five other mailers, or if any source file imports one. Claude planted a Resend import to make sure the test actually fails, then removed it. Locally the full suite passed: 88 test suites, 1,076 tests.

Version 13 of the shared rules is on a branch in the witus repo, waiting for my merge. It replaces the false line with what is true now (FlashLearnAI is Mailgun-only, and a test guards it) and adds "or a second mailer (an SMTP client such as nodemailer)" to the list of things not to add. It reaches the other repositories the next time the rules are propagated.

## Where it stands

I merged the FlashLearnAI branch on December 7, and the production deploy went green. Two checks are left: the next morning's reminder run should log zero failures, and Mailgun's log should show those reminders delivered. After that, the five SMTP settings in the hosting project can be deleted, because nothing reads them.

## What I took from it

- **A decision is not made until it is written where the agent reads.** Chat is not a place. The instructions file, the spec and the README are.
- **Fix the stale document in the same change.** "Later" means the next session obeys it first.
- **Write exceptions as exceptions.** Say what to keep and why, or a careful agent will undo it.
- **Check what the code imports, not what the docs or `package.json` say.** My own rule has said FlashLearnAI sends through Resend since version 8 went out in October, and it keeps saying so until version 13 reaches the other repositories. The code had stopped importing Resend back in February. The rule described what `package.json` declared, not what the code imported.
- **Turn the rule into a test where you can.** A sentence in a rules file depends on someone reading it. A failing test does not.
