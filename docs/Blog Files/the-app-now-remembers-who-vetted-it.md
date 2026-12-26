<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Unvetted Three of My Own Courses. Now the App Remembers Who Did It, and Why.
Slug:    the-app-now-remembers-who-vetted-it
Excerpt: A course on Learn.WitUS carried a vetted stamp and nobody could say who put it there. Now every vetting change
         keeps a name, a date and a reason. I used it first on my own courses, and I built a share link that gives
         nobody access they did not already have.
Tags:    Learn.WitUS, Building in Public, Curriculum Design, Content Review, Product Design
PUBLISH ONLY AFTER: witus-learn task 488 (`feat/vetting-record-and-share-link`) is merged with a green Production
deploy and migration 0093 has run (witus-learn task 487), because the post describes the record, the three unvetted
courses and the share link as live. Publish after #265, whose last section this one answers. Re-read on the day "no
course on the platform is vetted": if BAM has vetted one since, rewrite that paragraph with the true count. Never
mention money, membership or a co-op. BAM writes the synopsis.
-->

# I Unvetted Three of My Own Courses. Now the App Remembers Who Did It, and Why.

The last post ended on a line I did not like writing. My playwriting course, Monodrama I, had carried a **vetted**
stamp since August 18, and I could not say who put it there. Neither could the app. A vetting change saved the new
state and nothing else.

On Learn.WitUS, vetting is the gate between a course that anyone can read and a course that shows a Coming soon page
and asks qualified people to review it. A gate that big should not change without leaving a trace.

## What the record keeps

Every time a course is marked vetted or unvetted, the app now writes one row: who did it, in what role (the platform
owner or a school's admin), when, the stamp before and after, and a note if they typed one. The course's workspace
shows the latest, in plain words: "Marked unvetted on 2026-12-25 by BAM (platform owner): to be rebuilt first."

Two choices in that took longer than the code.

**The note is optional.** A required box gets "ok" typed into it, and then the record looks complete and says nothing.
An empty note is honest. The box asks "What did you check?" when you vet, because that is the question a reviewer would
ask next.

**The old stamps say they are old.** Every course vetted before this change shows "Who vetted it was not recorded:
vetting changes are recorded from 2026-12-25." I could have filled the gap with the likeliest name. But a
record that guesses about the past teaches you to distrust the parts that are real.

## Three courses I marked unvetted

Three courses on the platform still carried the August 18 stamp: AI Literacy, State Civics: Indiana, and a demo copy of
the civics course on a sample school. All three were written before the course method I now hold every course to: an
approved list of sources before a lesson is written, a brief, and a scoring rubric. They may be fine. Nobody has
checked them against that standard, so the stamp claimed more than anyone knew.

I did not click Mark unvetted three times. I wrote a database migration that clears exactly those three, matched by
school and course name so the same name on another school is untouched, and writes a record for each that keeps its
old date. It goes through review and runs on deploy like any other change. I tested it on a local copy: it cleared the
three, left a control course alone, and running it a second time changed nothing.

Learners who already enrolled keep every lesson. Vetting decides who can start reading a course, not who can finish.

After it runs, no course on the platform is vetted. That is a strange number to publish. It is also the true one.

## Why Monodrama I gets rebuilt before anyone reviews it

I found someone willing to review Monodrama I. I could have sent it to them as it stood. Instead it moved up the
rebuild queue, and the reviewer reads the edition that will ship.

The first step of a rebuild is a fresh list of sources, and it found the kind of thing a reviewer should not have to.
The course cited Beckett's *Krapp's Last Tape* as "(1958). Faber & Faber" and linked a copy. The copy is a 1965 Faber
reprint, bound with another Beckett piece, that a reader can only borrow. 1958 is the year of the premiere at the Royal Court
Theatre. The play was right and the date was real, but the citation pointed at a book that does not match it. That is
small, and a careful reviewer would stop at it, and then wonder what else was small.

## A share link that opens nothing new

I also wanted to share finished courses with more people for feedback. The obvious build is a link that lets whoever
holds it read the course. I did not build that.

A link that grants access is a second permission system. It has no name attached, it gets forwarded, and nobody can
say later who read what. This app already has a way to let one named person read an unfinished course: a review
invite.

So **Share for feedback** gives nobody access they did not already have. It appears only on a course that anyone can
already read: free, public, published and vetted. The link is the course's own address with a marker on the end. A
reader who arrives with that marker sees a note at the top saying they were asked for feedback and where to send it:
**Suggest a correction, comment, or question**, at the foot of every lesson. It goes to the instructor's feedback page,
which already existed. A signed-out reader gets a sign-in link that brings them back to the same place.

On a course that is not vetted, the box says why the link is not available and points to Invite reviewers instead.

Today that box says "Not available yet" on every course on the platform, because of the section above. I am fine with
that. A feature that is honestly idle beats one that quietly shares a course nobody has checked.

## Three things worth stealing

1. **Record who changed a gate, and say plainly when you do not know.** "Not recorded" is information. A guess in the
   same place spoils the rest of the record.
2. **If a share link has to grant access, it is an invite, and an invite needs a name.** Keep links to things people
   can already open.
3. **Change your own data the way you would change anyone else's.** A reviewed migration that writes its own record
   costs more than three clicks, and a year from now it still explains itself.

## References

Beckett, S. (1965). *Krapp's last tape, and Embers*. Faber and Faber. Internet Archive, borrow-only copy.
https://archive.org/details/krappslasttapeem00beck [Found with AI]

Royal Court Theatre. (n.d.). *Krapp's last tape* (1958) [Production record]. Royal Court Living Archive. Retrieved
December 25, 2026, from https://livingarchive.royalcourttheatre.com/plays/krapps-last-tape/ [Found with AI]
