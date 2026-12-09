<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   A Missing Name Is Fine. An Empty Name Lost the Whole Report.
Slug:    an-empty-name-lost-the-whole-report
Excerpt: My WitUS apps send their form submissions to one Inbox. It accepts a submission with no
         name and refuses one whose name is an empty string, and on Learn.WitUS every account
         made from an email sign-in link starts with exactly that name. What the contract says, how it was
         found, the one-function fix, what a check of every other app found, and what I would
         change about contracts between my apps.
Tags:    WitUS, Learn.WitUS, APIs, Validation, Zod, Better Auth, BrandAnthonyMcDonald.com
PUBLISH ONLY AFTER: bam-landing-page fix/remaining-forms-inbox-check (a5b1da5, or the bundle that carries it) is merged and its Production deploy is green. The Learn.WitUS half is done: bundle/parler-and-inbox-fix-2026-12-09 merged into main as 6025d1df on 2026-12-09, Production deploy success. Publish on or after the day my-forms-wrote-visitors-into-the-logs goes out, because this post links it. Rewrite "Where it stands" on the day, and the "other fixes are started, not done" paragraph and the app lists if any other app's fix/inbox-contract-2026-12-09 branch has merged by then.
-->

# A Missing Name Is Fine. An Empty Name Lost the Whole Report.

To my Inbox, a submission with no name and a submission whose name is blank are two different things. It takes the first and throws away the second.

My WitUS apps send their form submissions to one service, WitUS Inbox, where I read them. The Inbox checks each submission against a short schema. The name is optional. But if a name is there, it has to be at least one character long. An empty string is a name that is there and has no characters, so the Inbox refuses it, and the whole submission with it.

On Learn.WitUS, my course platform, every account first made from an email sign-in link starts with exactly that name: an empty string. So when a learner who never set a name reported a problem or sent a correction on one of my lessons, the copy meant for my Inbox was refused, every time. The learner saw a thank-you. The report stayed in Learn.WitUS's own tables. My Inbox never got it.

Here is what the contract says, how the problem was found, the fix, what a check of every other app turned up, and what I would change about how my apps agree with each other.

## What the contract says

The Inbox's ingest route checks every submission with this schema, written in Zod:

```ts
const IngestPayload = z.object({
  form_type: z.string().min(1).max(120),
  submitter_email: z.string().email().max(255).optional(),
  submitter_name: z.string().min(1).max(255).optional(),
  priority: z.enum(["normal", "high"]).default("normal"),
  payload: z.record(z.string(), z.unknown()),
});
```

The Inbox's contract document says the same in words: the name is a string of 1 to 255 characters, optional "because some forms don't collect them." That rule has been in the Inbox since its first ingest route, on April 22, 2026.

"Optional" there means one thing. In Zod, an optional schema allows `undefined` (Zod, n.d.). It does not allow an empty string, and it does not allow `null`. And an app never actually sends `undefined`: when JavaScript turns an object into JSON, a property whose value is `undefined` is left out (MDN contributors, 2026). So an app can send three different things, and the Inbox treats them differently. I ran each one through the Inbox's own schema, with the Zod version the Inbox installs:

| What the app had | What it sent | The Inbox |
|---|---|---|
| no name (`undefined`) | no `submitter_name` at all | accepts |
| an empty string | `"submitter_name": ""` | refuses with a 400 |
| `null` | `"submitter_name": null` | refuses with a 400 |
| one space | `"submitter_name": " "` | accepts a name made of a space |

The last row matters too. A space is one character.

A refusal is a 400 with the body `{"ok":false}` and nothing else. On its own side, the Inbox logs one line, `[ingest] schema invalid source=…`, with the sending app's name and no field. Neither side learns which field failed.

## Where the empty name came from

Learn.WitUS signs people in with Better Auth. Its magic-link plugin takes an optional name, "Only used if the user is registering for the first time" (Better Auth, n.d.). Learn.WitUS's sign-in form asks for an email address and nothing else. When the plugin creates a new account and no name came with the link, its code (version 1.7.14, the one Learn.WitUS installs) stores `name: name || ""`. So every account made that way, by a learner who never set a name afterward, is named the empty string.

Two routes sent that name to the Inbox. The problem reporter, `/api/report`, added on July 1, 2026, sent:

```ts
submitter_name: session?.user.name ?? undefined,
```

The lesson feedback route, which has forwarded feedback on my own courses to the Inbox since the same day, sent `learner.name ?? session.user.name ?? undefined`.

The `?? undefined` reads like it handles a missing name. It handles `null` and `undefined`. An empty string is neither, so `"" ?? undefined` is still `""`, and the empty name went out as it was.

The route didn't wait for the Inbox. It answered the learner `{ ok: true }` and let the send finish in the background, and when the Inbox answered 400, the sender logged one warning with the status and stopped. Bug reports and lesson corrections go to the Inbox at high priority, the level at which it texts me. A refused one never reached the step that sends the text.

I don't know how many were lost. The Inbox's log line names the app and not the field, and nothing counted the refusals. The reports themselves are still in Learn.WitUS, in its problem report list and its course feedback queue, so the count, when I want it, is the reports from accounts with an empty name since July 1.

## How it was found

It started on my personal site. On December 8 I built a `/speaking` page on BrandAnthonyMcDonald.com, on the same code as my hire and partner forms, and the forms were reviewed on December 8 and 9. One finding: those forms accepted email addresses the Inbox would refuse. The site checked for text, an at sign, text, a dot and text. The Inbox uses Zod's stricter email check. An address like `sam@example.c` got past the site and was refused at the Inbox. The same reviews found my forms writing visitors' emails and IP addresses into the site's logs, which has [its own post](/blog/my-forms-wrote-visitors-into-the-logs).

On December 9, the Claude session working on Learn.WitUS took the patterns from that review and asked the same questions of its own app. Does any route log the request, an IP address or an email? No. Does the per-email limit count the same value it stores? Yes. Does every route that sends to the Inbox send values the Inbox accepts? No. The empty name.

## The fix: one function, checked against the Inbox's own schema

Learn.WitUS fixed it in one place: the function every route already called to send to the Inbox. Before a submission is signed and sent, it now goes through `toInboxContract`:

```ts
export function toInboxContract(submission: InboxSubmission): InboxSubmission {
  const name = submission.submitter_name?.trim();
  const email = submission.submitter_email?.trim();
  const shaped: InboxSubmission = {
    ...submission,
    form_type: submission.form_type.slice(0, INBOX_FORM_TYPE_MAX),
  };
  if (name) shaped.submitter_name = name.slice(0, INBOX_NAME_MAX);
  else delete shaped.submitter_name;
  if (email && inboxEmail.safeParse(email).success) shaped.submitter_email = email;
  else delete shaped.submitter_email;
  return shaped;
}
```

It does four things and nothing else:

- **A blank or whitespace-only name is left out,** so the Inbox sees no name, which it accepts.
- **A long name is cut** to 255 characters.
- **An address the Inbox would refuse is left out** of `submitter_email`. Learn.WitUS accepts addresses up to 320 characters, and the Inbox stops at 255. The routes that need the address also carry it in `payload`, which the Inbox doesn't check.
- **`form_type` is cut** to 120 characters.

The choice that matters is dropping the field, not refusing the submission. A report with no name still reaches me. A report refused over its name doesn't.

The tests carry a copy of the Inbox's schema, taken from the Inbox's code on December 9, and check every shaped submission against it. The first test sends what the routes used to send, confirms the Inbox's schema refuses it, and then confirms the shaped version passes. There are seven new tests. The fix was merged into Learn.WitUS's main branch on December 9, and its production deploy succeeded the same day.

My site got the same function the same day, on a branch, placed inside the one function that sends to the Inbox, so no route can go around it. There the exposure was the photo galleries. When I share a gallery with a client, and when the client approves or comments on a photo, the Inbox gets a copy carrying the client's name from the gallery's stored record, and nothing on the server stops that name from being empty. Whether any stored gallery has an empty name, I haven't checked; that takes a database query. The branch also drops the name made of spaces that the guest speaker form could send. It isn't merged yet.

## What the check of the other apps found

A rule that broke one app could break others, so I asked for a read-only check of every repository in the ecosystem. One agent per group of repositories read each app's main branch and traced every path that sends to the Inbox. A second agent then tried to prove each finding wrong against the code. Nothing was changed.

It read 25 repositories besides Learn.WitUS. Nineteen of them send to the Inbox.

**Empty names.** No other app sends an empty name through an ordinary visitor's path. Only my site's gallery routes could, and only from a stored record. That is the branch above.

- **Ten never send a name:** Fly.WitUS, RealEstate.WitUS, Stay.WitUS, Centenarian Coach, Wanderlearn Field Reporter, the WitUS triage agent, CentenarianOS, Work.WitUS, Shop.WitUS and WitUS Agent Evals.
- **Six send one and guard it:** the ECS Specialization course page trims the name before it checks it, witus.online checks its own form fields, Stream.WitUS requires a trimmed name or uses the email address in its place, Invest.WitUS leaves an empty name out, Tour Manager OS sends no name when it is blank, and RideWitUS shapes both fields with the Inbox's own rules.
- **Three can send a name made of spaces,** which the Inbox accepts and shows as a blank name: my site's guest speaker form and galleries, the Fitness Data Analytics Course page, and FlashLearnAI, whose sign-up takes a name of two spaces and stores it as typed.

Several apps also put no cap on a name's length, so a name over 255 characters would be refused. Nobody types that, but nothing stops it.

**Three of the six had already written the guard.** Tour Manager OS has sent no name for a blank one since May 30. RideWitUS fixed the same kind of bug on October 5, when every one of its forwards was refused for a missing `payload`, and its fix checks each body against copies of the receivers' schemas before sending. Invest.WitUS, on October 29, wrote the rule into its sender: "an empty string is refused, so an empty name is left out." Learn.WitUS had been sending the empty name since July. The lesson was learned three times, in three apps, and stayed in each one.

**Email is the bigger gap.** Seven apps, my site among them, accept some addresses the Inbox refuses. Five use the same loose pattern my site used: text, an at sign, text, a dot, text. One uses Django's email check, and one checks only that the address isn't empty. `sam@example.c`, `first&last@example.com` and `josé@example.com` all pass the loose pattern, and the Inbox's schema refuses all three; I ran them through it. The worst cases:

- **witus.online's waitlist.** The Inbox is the only place those signups are kept. A refused signup tells the visitor to try again in a few minutes, and the same address fails the same way.
- **Invest.WitUS.** Its sender marks a failed report to try again, so the nightly retry sends it again and it is refused again, every time.
- **Wanderlearn Field Reporter's waitlist** checks only that the address isn't empty.
- **Stream.WitUS, Centenarian Coach and CentenarianOS's lead form** use the loose pattern. Stream.WitUS's own task list says its Inbox source isn't set up yet, so its sender isn't switched on.

Three more differ only on length: the Inbox stops at 255 characters, and the ECS Specialization course page, Fly.WitUS and the triage agent allow longer.

**Two apps don't follow the contract at all.** RealEstate.WitUS and Stay.WitUS each have a hand-written sender that sends no `form_type`, leaves out two of the three required headers and signs the body alone. Without its settings it does nothing, and with them every send gets a 401. That isn't the name rule, but it's the same failure: an app that believes it is talking to the Inbox and isn't.

**What happens after a refusal is the real problem.** In most of these apps the person sees success, the app keeps its own copy, and the Inbox copy is gone. What differs is whether anyone could tell. Most log the status. A few log nothing: CentenarianOS's lead email sender has an empty catch, three waitlists (Centenarian Coach, Wanderlearn Field Reporter and the triage agent) throw the result away, and the two hand-written senders ignore the answer. Two apps can find their losses later, because their stored rows show whether the send went through: the Fitness Data Analytics Course page and Invest.WitUS.

**The other fixes are started, not done.** Learn.WitUS's fix is live. My site's is on a branch waiting to merge. For fifteen of the other apps, the fix is one small branch each with the same pattern: the Inbox's own rules for name and email, blank fields left out, a refusal logged with its status and form type, and nothing dropped without a trace. RealEstate.WitUS and Stay.WitUS also need the standard sender. As I write this, all fifteen branches are pushed and none of them is merged.

## What I would carry

- **Optional means absent, not empty.** A receiver that accepts no value can still refuse an empty one. Leave the field out.
- **`??` doesn't catch an empty string.** `name ?? undefined` turns `null` into nothing and passes `""` straight through. Trim, then check that something is left.
- **Shape at the one place that sends.** Every Learn.WitUS route went through one function, so one fix covered them all. The contract belongs there, not in each route.
- **Test against the receiver's schema, not your memory of it.** A copy of the schema can drift, so the test says where it was copied from and when. It still beats checking against nothing.
- **Drop the bad field, keep the submission.** A report with no name is still a report.
- **A refusal nobody reads is a silent drop.** A log line with a status is not the same as someone finding out. If the Inbox named the field that failed, without its value, its one log line would have pointed straight at the name.
- **A lesson that lives in one app stays in one app.** Three apps had written this guard before Learn.WitUS shipped without it. The contract lives in the Inbox's code, and each sender rewrote its own copy of it. That points at one shared copy every sender uses, which doesn't exist yet.

## Where it stands (December 9, 2026)

- **Live:** Learn.WitUS's fix, merged December 9, production deploy succeeded.
- **Waiting to merge:** my site's fix, on the branch with the rest of its form fixes.
- **Open:** fifteen branches, one per app, none merged. Until each one merges, the lists above still describe that app.
- **Not counted:** how many submissions were lost. Each app's own copy is the place to count them, starting with Learn.WitUS's reports from accounts with an empty name.

## References

Better Auth. (n.d.). *Magic link*. Retrieved December 9, 2026, from https://www.better-auth.com/docs/plugins/magic-link

MDN contributors. (2026, October 26). *JSON.stringify()*. MDN Web Docs. Retrieved December 9, 2026, from https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/stringify

Zod. (n.d.). *Defining schemas*. Retrieved December 9, 2026, from https://zod.dev/api
