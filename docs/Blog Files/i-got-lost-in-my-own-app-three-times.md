<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Used My Own App for One Evening and Got Lost Three Times
Slug:    i-got-lost-in-my-own-app-three-times
Excerpt: The recorder worked, the printed tasting log was right, and the course switch did what it said. I still
         could not find the first, fill in the second, or read the third. Nothing was broken. Each screen was
         correct and sent me the wrong way.
Tags:    Learn.WitUS, Better Vice Club, UX, Building in Public
PUBLISH ONLY AFTER: witus-learn task 486 (`bundle/check-and-semver-2026-12-22`) is merged with a green Production deploy, since the three fixes below ship in it. Publish after #264, which it follows. Never mention money, membership or a co-op. BAM writes the synopsis.
-->

# I Used My Own App for One Evening and Got Lost Three Times

On the evening of December 22 I used three parts of Learn.WitUS the way anyone else would: the recorder I had shipped
that day so I can keep audio or video of my own tastings at Better Vice Club, the printed Taster's Journal from the
week before, and the switch that takes a course public. I got lost three times.

Nothing was broken. Each time the screen was correct, and it still sent me the wrong way.

## 1. The recorder I could not find

I went to my journal, saw my list of entries, and found no way to record anything. I reported it as missing.

It was there. A recording belongs to one entry, so the recorder lives on that entry's own page, below the entry's
form. A coffee entry's form is long. I never scrolled past it.

The fix was two small changes. The journal list now has one line, shown only to me, saying where recording lives. Each
entry has a **Record this tasting** link at the top that jumps down to the recorder.

The recorder was placed where the code that owns it lives. I looked where my task starts, which was the list.

## 2. One instruction for three kinds of rows

The printed journal has a calibration log for the first tasting drill in my How to Taste Anything course. It printed
one instruction above the table: tick the cup where each taste first became clear.

That instruction is right for three rows. Sweet, sour and salty each get three cups, weakest to strongest, so there is
a cup where the taste becomes clear.

It is half right for the next two. Bitter and astringency share the same three cups of tea, steeped two, five and ten
minutes, and the two ticks can land on different cups, because one is a taste and the other is a feeling.

It is wrong for the last two. Umami compares broth with water salted to about the same saltiness. Weight compares skim
milk with whole milk. There is no third cup, and nothing "becomes clear". The question is what one has that the other
does not.

So I read the table, got to the umami row, and stopped.

The page now says how to fill each kind of row, and each line restates a step from the course's own procedure, so the
book cannot teach something the lesson does not. The empty third box on the two pair rows is shaded. The page also has
a fixed size, and the build that prints the book fails when anything spills off a page. The instructions did not fit
the first time, so I shortened two lines and took a twentieth of an inch off each row.

## 3. The checkmark I read as a promise

I wanted my playwriting course, Monodrama I, public but not yet reviewed, so that people who know the craft could offer
to review it. When I chose Make public, the confirmation listed what it checks, and the first line was a check mark
beside the word **Vetted**.

I read that as "this will mark it vetted". It meant "this course is already marked vetted". The course had carried that
stamp since August 18, the day a one-click Mark vetted button arrived on each course's page. I do not know who clicked it, and neither does the app,
because a vetting change leaves no record of who made it or why.

The fix was wording first. The box now says what is true and what will follow from it: "Already marked vetted, so
every lesson opens to everyone", or "Not vetted yet, so it opens as a Coming soon page that takes review offers". The
course's own page now has **Mark unvetted** next to that line, where before it was a bulk action on a different page.

## The fourth one, found while testing the third

In testing, one Mark unvetted came back with a success status and changed nothing in the database. I could not make it
happen again. I could stop trusting the status, though: the route answers success even when no row was written, so
the button now reads the course that comes back and says it failed if that course is still vetted.

## Three things worth stealing

1. **Start the feature from where a person starts the task, not from where the code lives.** Then add one line where
   they will look first.
2. **Make a label say whether it describes the present or promises the future.** "Vetted" does neither. "Already
   marked vetted" does one.
3. **Trust the row, not the status code.** A save that answers success and writes nothing should look like a failure
   on screen.
