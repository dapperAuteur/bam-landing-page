<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   My Status Reports Can Hear Me Now
Slug:    my-status-reports-can-hear-me-now
Excerpt: The status reports Claude sends me three times a day could not hear me. A reply went
         nowhere. Now each report has its own reply address with a token only my copy carries,
         so my answer reaches the next Claude session and a forged one has nowhere to go. The
         same morning, an order written only in a task file kept my Inbox refusing every form.
Tags:    AI Agents, Email, Mailgun, Security, Operating Model, WitUS, Learning in Public
authorship: "human-written-ai-drafted"
synopsisPlaceholder: "BAM writes this before publishing."
PUBLISH ONLY AFTER: (1) this content branch is merged; (2) witus `feat/report-replies` is merged with its Production deploy green, the Mailgun receiving route and the two variables are set, and one real reply to a report has been seen at a Claude session start, because the post describes replies as working (on 2026-12-14 the branch, with the per-report token, merged to witus `main` as `0495297`, Production deploy success, and `/api/reports/reply` answered 401 to an unsigned POST, so its required variables were set; still unconfirmed then: the Mailgun route, `REPORTS_REPLY_TO`, and a real reply; re-read "How a reply travels now" and "Why the address carries a token" against the code on `main` if it changed again); (3) "Three Reports a Day So I Can Stop Prompting" (`three-reports-a-day-so-i-can-stop-prompting`, ledger #252) is live, because this post links it; (4) BAM has written the synopsis. On the day, rewrite "Where it stands" with the date of the first real reply, and update the Inbox paragraph if the Inbox's migration baseline and workflow exist by then, and the smaller-changes list for anything merged. Never print an email address. Links #252 only.
-->

# My Status Reports Can Hear Me Now

In [Three Reports a Day So I Can Stop Prompting](/blog/three-reports-a-day-so-i-can-stop-prompting) I laid out the plan: Claude writes me a status report at 7 am, 1 pm and 7 pm Eastern, so I can stop reading summaries and typing the next prompt. On December 14 the first one went out by itself at 7:08 AM. The email carried the PDF. The EPUB went to my Kindle.

Then I asked whether Claude could read my replies to it.

The answer was no.

## Where my reply went

The report came from a no-reply address, and the email had no Reply-To. So a reply went to Mailgun's mail servers for that domain. Nothing there forwarded it anywhere. It was dropped.

A report I can read but not answer is half a conversation. The section I read on my phone is the decisions I owe. If I answer one from my phone, the answer has to reach the session that acts on it. So I said: "make replies go to you."

## How a reply travels now

1. **Each report has its own reply address.** The Reply-To is a fixed mailbox name, plus the report's stamp (its date and time), plus a 16-character token. The token is an HMAC of the stamp: a short code computed from the stamp and a secret that lives only on my server and my laptop. Without the secret, nobody can work it out.
2. **Mailgun forwards it.** A receiving route in Mailgun matches that address pattern and forwards anything sent to it to an endpoint on witus.online. A route's recipient filter takes "Python-style regular expressions," and Mailgun's own example handles "plus addressing," where extra text rides along in the address after a plus sign (Mailgun, 2025).
3. **The endpoint checks three things, in order.**
   - **Mailgun's signature on the forward.** Mailgun signs every post with a "Hex-encoded HMAC-SHA256 of timestamp + token" (Mailgun, 2026b). That token is Mailgun's own random one, not mine. The key is a webhook signing key, which is "not your API key" (Mailgun, 2026b). If the signature does not match, "the request is not from Mailgun" (Mailgun, 2026b), and the endpoint refuses it.
   - **The token in the address matches the report's stamp.**
   - **The sender is my reports address.**
4. **It becomes a note.** The endpoint stores my reply in the same table as the notes I write on my task page, /admin/tasks. It keeps Mailgun's stripped text, which Mailgun describes as "the text version of the message without quoted parts and signature block (if found)" (Mailgun, 2026a). So the note is my answer, not my answer with the whole report quoted under it. A reply with a question mark in it is stored as a question.
5. **Some things are never stored.** Email addresses inside the text are replaced with a placeholder. Anything that looks like a secret is refused, not stored. And Mailgun retries a forward that fails: any answer other than a 200 or a 406 gets tried again "for a total of 8 hours" (Mailgun, 2026a). So the same text for the same report within 24 hours is stored once.
6. **The next session reads it.** Every Claude session runs a check at its start and its end that prints my unread notes and questions. A reply shows up there, labeled as a reply to that report, and the session answers it.

## Why the address carries a token

The first version of this built one fixed reply address for every report. It checked Mailgun's signature and the sender, and that was all.

Here is the hole. The From line of an email can be forged. Mailgun's docs list two sender fields: one taken from the conversation between mail servers, and one from the message's From line, and they say the first "may differ from From MIME header" (Mailgun, 2026a). Neither one proves who wrote the email. Mailgun's signature proves that Mailgun sent the forward. It says nothing about who wrote the message Mailgun received.

So without the token, anyone who knew two addresses, the reply address and mine, could send a forged reply. It would pass the signature check, because Mailgun really did forward it. It would pass the sender check, because the From line said it was me. And the next Claude session would read it as my words.

That is the lesson of this build. These notes are not comments on a web page. They are instructions to an agent that writes and pushes code. So who wrote a note matters as much as what it says.

The token closes that door. It appears only in mail sent to me. A stranger could guess the mailbox name and the date of a report, but not the 16 characters after them. A forged reply has no valid address to write to.

## Where it stands

The code was merged and deployed on December 14. The last steps are mine: the route in Mailgun, the setting that puts the reply address on each report, and one real reply that the next session reads. Until a reply makes that whole trip, I count this as not working.

## The same morning: an order that lived in one file

Replies are about getting my words to the session that acts on them. The same morning showed what happens when an instruction is written down, but not where the action happens.

My WitUS Inbox is where the forms from every one of my apps land. That morning it got a way to mark submissions as spam. The task for it said: run two SQL files first, then merge, because the new code writes three new columns.

The merge happened first, at 8:51 AM.

From then on, the Inbox refused every submission from every app with a 500 error. Vercel's log shows five refused between 9:09 and 9:45 AM. Those five are lost, because the log does not keep what was sent.

Claude found it while checking my checklist ticks against the remote repositories. A read-only query showed the three columns did not exist. I ran the two SQL files at about 10:30 AM. The columns and the new table appeared, and three new submissions landed within minutes.

The order "SQL, then merge" was right. It lived in one place, a task file, and the merge button does not read task files.

I already have a rule for this. Any step that must run after a deploy, a migration included, runs from a workflow when the code merges, so a merge cannot get ahead of its SQL. The Inbox does not have that workflow yet. Its database schema was pushed straight to the database instead of built from migration files, so there is no migration history to run from. Before a workflow can run the Inbox's migrations, the Inbox needs a baseline: a starting point that marks everything already in the database as applied. That is the next job. It is not done.

## The smaller changes of the day

- **Hotel and venue inquiries now text me.** The venue inquiry form on Stay.WitUS, my hotel app, sent each inquiry to the Inbox at normal priority. I asked to raise it. The fix is one line: high priority, which makes the Inbox's triage send me a text. On a branch, not merged.
- **Tour Manager sign-up checks the email the way the Inbox does.** Sign-up accepted a few addresses the Inbox refuses, such as `name@b.c` or one with two dots in a row, so I could not answer those people from the Inbox. Sign-up used to call the sign-in service straight from the browser, so there was no server step to put a check in. Now a server step checks the address first and asks for another one if it fails. Nine new tests. On a branch, not merged. One question is still mine to answer: the "email me a code" login can also create an account, without the check.
- **WitUS.online gives a WitUS address.** The privacy page, the terms page and the waitlist message pointed people to another product's address. In my words: "I'd prefer a witus address." Now all three give a WitUS address. Merged and live the same morning.
- **Fourteen apps merged their Inbox contract fixes** that morning, and WitUS.online itself made fifteen just after 11 AM. Every Production deploy was green. Each app's test submission had to wait for the outage fix, because the Inbox was refusing everything.

## What's next

The test for replies is the same as the test for the reports: one real reply, sent from my phone, read and answered by the next session. And a baseline for the Inbox, so the next "run the SQL first" is a workflow, not a sentence in a task file.

## References

Mailgun. (2025, October 1). *Route filters*. Mailgun Documentation. https://documentation.mailgun.com/docs/mailgun/user-manual/receive-forward-store/route-filters

Mailgun. (2026a, September 24). *Receiving messages via HTTP through a forward() action*. Mailgun Documentation. https://documentation.mailgun.com/docs/mailgun/user-manual/receive-forward-store/receive-http

Mailgun. (2026b, October 6). *Securing webhooks*. Mailgun Documentation. https://documentation.mailgun.com/docs/mailgun/user-manual/webhooks/securing-webhooks
