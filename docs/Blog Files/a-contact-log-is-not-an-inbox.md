<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   A Contact Log Is Not an Inbox
Slug:    a-contact-log-is-not-an-inbox
Excerpt: Learn.WitUS has a rule against building anything that works like an inbox. Then I needed to
         keep track of who I had called and when to call back. Here is where I drew the line, the test
         that holds it there, and three small decisions about dates, dead zones and double saves.
Tags:    Learn.WitUS, Product Decisions, Privacy, Offline, Accessibility, Engineering Judgment
authorship: "human-written-ai-drafted"
synopsisPlaceholder: "BAM writes this before publishing."
PUBLISH ONLY AFTER: this branch is merged, BAM has written the synopsis, and witus-learn feat/contact-log-docs-and-polish (task 466) is merged and deployed (the focus and dark-mode fixes described below; done 2026-12-15, main aa42e13c), and witus-learn feat/using-learn-contact-log-lesson (task 467, the lesson named below) is merged and its seed run is green. The contact log itself is live (witus-learn main 3760e28b, migration 0090, 2026-12-15). Links to #126, a-signal-not-a-conversation, which must be live first or the link is dead.
-->

# A Contact Log Is Not an Inbox

My Field Log is the part of Learn.WitUS where you plan and record documenting a place. A project has stops, and each stop has notes, directions and a checkbox for when you have been there.

What it did not have was a place to write down the part that comes first: the email you sent, the call nobody returned, the person who said to try again in January. The closest thing was a journal tab, one running list for the whole project. To find a stop's history, you searched the page for its name and hoped you had typed it the same way each time.

So I asked for a contact log with follow-up dates. That ran straight into a rule I had already written.

## The rule it had to live with

Learn.WitUS does not carry conversations between people, and nothing may be built that turns it into a place where messages collect. I decided that in September, when the question was [parents messaging teachers](/blog/a-signal-not-a-conversation). A message brings duties with it: someone has to moderate it, keep it, produce it on request and notice when it is being used to harm a child.

A contact log looks like it breaks that rule. It has text, a date and a person at the other end. The difference is who it is for. A message is addressed to someone. A log entry is a note to yourself about something that already happened somewhere else.

That gave me a short list of what it must never have:

- **No recipient.** An entry belongs to a stop, not to a person with an account.
- **No read state.** Nobody is told that anything was seen.
- **No sending.** The form says so under the text box: "Nothing is sent to anyone."
- **No wider audience.** The people on the project can read it. Peer reviewers, who can see the rest of a project when you ask for a review, cannot.

A test lists the table's eleven columns and fails if one is added. A comment can be ignored. A failing test starts a conversation, and the right one to have is whether this is still a log.

## Three decisions underneath

**A date is a date, not a moment.** "Follow up on December 22" does not have a time or a time zone. The server runs on UTC, so on a December evening in Indiana it already thinks it is tomorrow. If the server decided what was due, follow-ups would turn up a day early every night. So the date is stored as a plain date, and your own browser decides what "today" is.

**A dead zone should not cost you the note.** Some of these visits happen where there is no signal. An entry written offline waits on the phone, says it has not been sent yet, and goes when the connection comes back.

**Sending twice should save once.** If the connection drops after the server saved an entry but before the phone heard about it, the phone will send it again. The phone gives each entry its id before the first try, so the second copy is recognized and ignored.

One more small thing saves the most taps. Logging a new contact finishes the earlier follow-up at that stop, because calling them back is usually what the reminder was for. There is a checkbox for the times it isn't.

## What the browser showed that the tests didn't

The tests passed. Then Claude drove the real page in a real browser, at phone width and in dark mode, and two things turned up.

After you saved an entry, keyboard focus fell back to the top of the page. Anyone working without a mouse would have had to travel down the whole list of stops again after every save. Focus now returns to the button that opened the form.

And the gray address line on every stop, which had been there for months, measured 2.5 to 1 against the dark background. The accessibility standard asks for at least 4.5 to 1. It had nothing to do with the new feature. It was just the first time anyone had measured that card.

The last piece was a lesson. Learn.WitUS teaches its own tools in a short series of courses, and "Teach and run your course" now has one on the contact log. Its exercise is the smallest useful loop: log one contact on a stop, set a follow-up a week out, find it again above the tabs where follow-ups collect, and mark it done.

## Three things worth stealing

- **When a feature looks like the thing you banned, write down what would make it that thing.** Then put the list in a test.
- **Let the reader's clock decide what is due.** Store the day, and compare it where the person is.
- **Give a record its id before you send it.** Then a retry is safe, and nobody has to remember whether the first one went through.
