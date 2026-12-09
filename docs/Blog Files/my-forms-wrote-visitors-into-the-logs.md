<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   My Site's Forms Wrote Visitors' Email and IP Addresses Into the Logs
Slug:    my-forms-wrote-visitors-into-the-logs
Excerpt: Since August 2025, the forms on BrandAnthonyMcDonald.com had been writing visitors' email
         addresses into the site's logs, and, through the request object the code handed the logger,
         their IP addresses and browser details. A review of a new page found it on December 8. What
         was logged and since when, what the fix changed, what happens to the rows already written,
         what the database still holds, and the other fixes from the same two days.
Tags:    Privacy, Security, Logging, Next.js, MongoDB, BrandAnthonyMcDonald.com, WitUS
PUBLISH ONLY AFTER: the bundle carrying fix/remaining-forms-inbox-check and fix/old-log-rows-cleanup is merged and its production deploy is green, and bam-landing-page task 133 has run (old log rows redacted). Update "Where it stands" on the day.
-->

# My Site's Forms Wrote Visitors' Email and IP Addresses Into the Logs

If you hand a logger the whole request, it keeps whatever it can read from it.

My site's logger read two things from any request it was given: the visitor's IP address and their browser's user agent, the line that says which browser and system they use. It stored both next to the log line. Most of my site's forms handed it the request on every line they logged, and several also wrote the visitor's email address into the line itself. The first commit that did this is dated August 19, 2025. I found out on December 8, 2026.

Here is what was logged and since when, how it was found, what changed, what happens to the rows already written, and what the database still holds.

## What a log line looked like

This is the part of the logger that did it. When a call passed `request`, the logger added two fields on its own:

```ts
if (request) {
  metadata.ipAddress = getClientIp(request);
  metadata.userAgent = request.headers.get("user-agent") || "unknown";
}
```

And this is the line the hire and partner forms wrote when a request went through:

```ts
await Logger.info(LogContext.SYSTEM, `${formType} form: submission accepted`, {
  request,
  metadata: { inboxId: audit.inboxId, email: sanitized.email },
});
```

Nothing at the call site says "store the IP address." The word is `request`, and it reads like context. Inside the logger it became two fields on a row in the database, MongoDB Atlas, kept with no expiry. Nothing in the code creates an index that would delete old log rows.

## How it was found

On December 8 I asked for a `/speaking` page, where a podcast host or an event organizer can invite me on. It was built on the same path as my hire and partner forms: the same spam check, rate limit and audit row, and the same signed request to WitUS Inbox, the service that receives form submissions from all my apps.

Then an adversarial review read the new page, a pass over finished work that looks for what is wrong with it. It found problems on the page, and four more in the shared handler behind the hire and partner forms, written in April. One of the four was the line above: it wrote the visitor's email, and through `request`, their IP address and user agent.

Those four were fixed that evening. A second review of the fixes found the same leak in more places: the other log lines of the hire and partner forms, the `/intake` survey, and the `/speaking` page itself. Every log line in the speaking handler passed `request`, including the "submission accepted" line, whose comment said it logged identifiers only. Its test checked the metadata the handler passed and it passed, because the IP address and user agent were added inside the logger, where the test never looked.

The next day, a search of the whole codebase for every log call that passed the request or a personal field found the rest.

## What was logged, and since when

Each row is the first commit that wrote it, found in the git history.

| Where | What it kept | First commit |
|---|---|---|
| The system log, on any line given the request | IP address and user agent | August 19, 2025 |
| The contact form's log | name, email, IP address, user agent | August 19, 2025 |
| The admin sign-in code | my admin email on each session check, and the email sent to an older sign-in route the login page no longer uses | September 7, 2025 |
| The education forms' log (the Corvids, Better Vice Club and ElementaryMBA forms) | name, email, school, district, city, state, country, IP address, user agent | August 26, 2025 |
| The guest speaker form's log | name, email, IP address, user agent, and until May 20, 2026 the whole form when a required field was missing | January 15, 2026 |
| The client portal's analytics | the viewer's IP address and user agent on each view, the client's email on every event, and the client's note on a proposal response | February 28, 2026 |
| The workout feedback form's log | email when given, IP address | March 2, 2026 |
| The hire and partner forms | email on the accepted line, IP address and user agent on every line | April 27, 2026 |
| Inbox failure lines for the contact, education and guest speaker forms and the client galleries | IP address and user agent | May 20, 2026 |
| The `/intake` survey | email, IP address, user agent | May 25, 2026 |
| The `/speaking` page | IP address and user agent | December 8, 2026 |

Two smaller things turned up in the same search. The email service printed the recipient's address to the server console when mail was not configured. And an older sign-in route that the login page no longer calls logged the length of each password sent to it, and one debug line, skipped in production, logged the first ten characters of the stored password hash. Neither is a password, and neither belonged in a log.

## Why it lasted

Three reasons, and none of them is that the code looked careless.

**The IP address and user agent were added inside the logger.** You could read the `/speaking` handler line by line and not see an IP address anywhere in it.

**The logs had a second job.** The contact, education and guest speaker forms rate limited by counting their own log rows: three an hour and ten a day per IP address, five a day per email. To count by IP address and email, the rows had to hold them. As long as the limiter read the logs, removing the personal data from the logs would have switched the limit off.

**My own rule didn't reach the old code.** Since July 4, 2026, the shared standard for every app in my ecosystem has said to log only identifiers such as the form type, the submission id and the HTTP status, and never emails, payloads or request bodies. Every form but one was written before that rule. The `/speaking` page was written after it and still broke it, because the call site never mentions an IP address.

The OWASP Logging Cheat Sheet does list the user's IP address as one of the "who" properties a security log often records (OWASP Cheat Sheet Series Team, n.d.). It also lists names and email addresses among the data that "may also need to be treated in some special manner before the event is recorded," and suggests "deletion, scrambling or pseudonymization of direct and indirect identifiers where the individual's identity is not required" (OWASP Cheat Sheet Series Team, n.d.). A line that says a form went through doesn't need to know who sent it. The rate limiter does, so that is where the IP address now lives.

## What changed

The fix came in two passes.

**The first pass is live.** It was merged and deployed the night of December 8 (bundle `a7265a5`). The hire, partner, `/intake` and `/speaking` forms no longer hand the logger the request on any line. The accepted line logs the Inbox's id for the submission and the form type. A failed database write logs the error's name instead of the driver's message, which can repeat the document it failed to write.

**The second pass is on branches, waiting to merge.** It covers everything else:

- **The logger can't take a request.** The main logger, the analytics logger and the sign-in logger no longer accept one. If an old call site still passes it, it is dropped, never stored.
- **A last-line guard on every log row.** Before a row is written, keys that name personal data (email, name, phone, message, notes, IP address, user agent, payload and similar) are dropped at any depth, and anything shaped like an email address in the message or a string value is masked. It is there for the next slip, not instead of fixing the call sites, which were fixed too.
- **Rate limits count submissions, not logs.** The contact, education and guest speaker forms now count their submission rows, which already keep the IP address and email the limit needs. The logs no longer have a reason to hold either.
- **An Inbox failure logs the form type and the HTTP status.** On a failure, the code no longer reads the Inbox's response body, which used to be pasted into the failure message. The real Inbox answers a refusal with `{ok:false}` and nothing more, so the risk was whatever else might answer at that address.
- **Client portal events say which project, not who.** Every client portal event stored the client's email, and a proposal response also stored the client's note. One of the routes that records these events has no sign-in check, so it stored whatever email a request named. The events now keep the project id, and a project has one client, so nothing is lost.
- **The smaller leaks are gone:** the recipient address in the mail service's console line, the password length and hash prefix, and an unused function that searched the logs by email and IP address.
- **The tests read the stored row.** The new logging test writes through the real loggers with the database mocked and checks what would have been saved, not what the call site passed, and the form tests check every log level. The suite on that branch is 344 tests in 26 files. With the old code put back under the new tests, 39 of them fail.

## The rows already written

Fixing the code stops new rows. It does nothing for the old ones.

A second branch adds two scripts. The first is read-only: for each log collection it prints how many rows hold personal fields, their date span, the indexes and whether any of them expires rows. It never prints a value from a row. The second removes the personal fields. It is a dry run unless told to apply, and running it twice is safe.

It redacts rather than deletes. Each row keeps its event, status, reason, form type and timestamp, because the admin dashboards count those. Deleting the rows would empty the charts and gain nothing once the personal fields are gone.

The same script can also add an expiry. The recommendation is 90 days for the six log collections, the longest window the dashboards show, which would delete every log row older than that soon after the index is created. That one is my decision, and it isn't made yet. Redacting the live rows does not change any backup snapshot that already exists.

Claude has not run either script against production. They were tested against a throwaway local database seeded with rows in the old shapes, where a second run redacted nothing. They run after the second pass is deployed, because rows written before that deploy still arrive with personal data. Until the audit runs, I don't know how many rows there are, or whether anyone ever added an expiry by hand.

## What the database still holds

After both passes and the cleanup, this is what stays:

- **Every form's submission row keeps the IP address,** for the rate limiter, with no expiry, and every form but guest speaker also keeps the user agent. The guest speaker rows now store the IP address on purpose, for their limit. A retention rule for submission rows is a recommendation, not a change.
- **The privacy policy in the site's repository** lists name, email address and message as what the contact form collects. It doesn't mention IP addresses or say how long logs are kept. Whether to add a line is on the cleanup task.

## Other fixes from the same two days

The reviews found more than the logging, and the same branches fixed it.

- **The email check matches the Inbox.** The site accepted any address shaped like text, an at sign, text, a dot and text. The Inbox checks with a stricter pattern. So an address like `name@example.c` passed the site and failed at the Inbox. On the hire, partner and `/intake` forms the visitor got an error; on the contact and education forms the visitor got a thank-you. Either way the request never reached my Inbox. Every form now uses one shared module with the Inbox's own pattern (hire, partner, `/intake` and `/speaking` in the first pass, the rest in the second), compared against the Inbox's checker on 200,000 generated inputs with no differences. A bad address now gets an error next to the field. The guest speaker form had no email check at all.
- **A rate limit that never fired.** The per-email limit counted the address as typed, but the stored row had `<` and `>` stripped out. For an address with either character, the count never matched its own earlier rows, so the per-email limit never fired for it. The IP limits still applied. Each field is now cleaned once, and the limit, the validation, the stored row and the Inbox all use that same value.
- **Validation checks the cleaned value.** A name typed as `<<` passed a two-character minimum and then reached the Inbox empty. A request body that wasn't an object, or a field that wasn't text, crashed the handler with a 500; it is now a 400 with a reason. (The Inbox's rule on blank names has [its own post](/blog/an-empty-name-lost-the-whole-report).)
- **The contact form's own default was rejected.** Its default service, "Developer Relations," was missing from the server's list since February 28, 2026, so a visitor who kept the default got "Please select a valid service type." One shared list now feeds the form and the server. This is in the second pass.
- **Speaking requests come in at high priority.** They reach the Inbox marked high, so it texts me; hire and partner stay normal. The page promises a reply within two business days, from one value the page, the form and the confirmation share. It also names where I take unpaid appearances: schools, public libraries, museums, nonprofits and free community meetups with no ticket price.
- **The footer and the dashes.** The footer's hours line becomes "Monday to Saturday, by appointment · Closed Sunday," and 76 more en and em dashes in 71 strings of visible copy are gone.
- **The `/learn` courses are marked Live.** Two courses still said "Coming soon" with ship dates of June 10, 2026 and late July 2026, both past. Their material is public in their repositories, so both are now Live and linked, each with a note that its videos aren't finished. A test keeps ship dates from coming back.
- **Names match my record.** freeCodeCamp is spelled its own way. The `/experience` description named two companies that are not in my verified work record, and now names only what is. On a branch waiting to merge, my past role at Dgraph reads Developer Relations, the title on the record, instead of Developer Advocate.
- **On Better Vice Club and Learn.WitUS, a help lines page.** `/support` lists help lines, treatment finders and peer support, each linked to the organization's own site. Its text buttons now fill in the keyword each organization asks for: HOME to Crisis Text Line, CONNECT to Kids Help Phone (PARLER for its French line), SHOUT to Shout, HELLO to Text About It, and AYUDA to the Spanish lines of 988 and Crisis Text Line. Lines with no keyword, such as 988 in English and the Veterans Crisis Line, stay plain, and SAMHSA's keyword is your own ZIP code, so it isn't filled in. A check on my phone found Shout's button opened an empty message; it now copies Shout's own link exactly. That work is on Learn.WitUS's main branch.

## Where it stands (December 9, 2026)

- **Live:** the first pass, for the hire, partner, `/intake` and `/speaking` forms.
- **Waiting to merge:** the logger, the remaining forms, the client portal analytics, the cleanup scripts and the Developer Relations title, in one bundle with this post. On that bundle all 360 tests pass, and the type check and a production build are clean.
- **Waiting on me:** running the audit and the redaction against production, and deciding on the 90-day expiry.

## What I would carry

- **A logger that takes the request stores what it can read.** Pass the fields you mean, by name.
- **Test the stored row, not the arguments.** The `/speaking` test checked what the handler passed and missed what the logger added.
- **Logs that do a second job hold what that job needs.** Give the job its own data, and the logs can go back to holding events.
- **Clean once, then use that value everywhere.** Validation, the limit, the stored row and the downstream service should all see the same string.
- **Match the check downstream exactly.** A looser check upstream turns into a lost request.
- **Fixing the code doesn't fix the rows already written.** Plan the cleanup in the same change.

## References

OWASP Cheat Sheet Series Team. (n.d.). *Logging cheat sheet*. OWASP Cheat Sheet Series. Retrieved December 9, 2026, from https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
