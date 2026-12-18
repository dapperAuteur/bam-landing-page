<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   My Tasting School's Review Page Lists Nothing. That Is the Right Answer.
Slug:    the-review-page-lists-nothing-on-purpose
Excerpt: I built one page where an expert can find every course waiting for review. On Better Vice Club it
         lists zero courses, because every course there is about to be rewritten, and asking an expert to
         check text I know will change wastes their afternoon.
Tags:    Learn.WitUS, Better Vice Club, Course Design, Reviewers, Product Design, Learning in Public
PUBLISH ONLY AFTER: witus-learn task 478 is merged with a green Production deploy and learn.witus.online/review loads, because the post links it. Re-read the counts on the day (/review on learn.witus.online and bettervice.club). If the Coffee Taster's hold has been released by then, Better Vice Club's page lists it: rewrite "Zero on purpose" to say so. Never mention money, membership or a co-op. BAM writes the synopsis.
-->

# My Tasting School's Review Page Lists Nothing. That Is the Right Answer.

Every course on Learn.WitUS stays held until someone who knows the subject has read it. A held course does not disappear. It shows a "coming soon" page with a small panel where a visitor can say one of two things: I would like to take this, or I could help review it.

That panel had a problem. An expert only found it by landing on the right course page by luck. A land surveyor had no way to learn that a course on surveying was waiting for one.

So this week I built one page, **Help review a course**, at [learn.witus.online/review](https://learn.witus.online/review). It lists every course on that school that is waiting for review, grouped by subject. Each row links to the course's own panel with "help review" already picked, so the volunteer lands on the form, not on a page they have to read to find it.

Fourteen courses also carry one plain line saying who they need. Surveying needs a licensed land surveyor. Map and compass needs a search-and-rescue member or a land-navigation instructor. Those sit at the top, because a specific ask gets a specific yes.

## Zero on purpose

The same page on Better Vice Club, my tasting school, lists nothing.

That is not a bug. Every course published there carries a hold that says, in effect, "this is the first edition, and it is waiting for its rebuild." I wrote those courses before I had a written standard for a finished course, and I am rebuilding them one at a time from sources I have opened and read.

Asking an expert to review a course I already know will be rewritten is asking them to spend an afternoon on text that is about to change. So the page leaves out any course whose hold says that. When I finish reading the rebuilt coffee course and release its old hold, it is the first course the page will show.

On learn.witus.online the page lists 274 courses today. Another school on the platform lists 21. Better Vice Club lists none, and the empty page says so in one sentence instead of looking broken.

## The hold text is a note, so the code cannot guess at it

The hold is an editor's note. It never appears on a public page. The review page still has to read it, to tell "first edition, waiting for its rebuild" apart from any other reason a course is held.

Code that reads a sentence a person wrote is fragile: change one word in the note and the page quietly starts listing courses it should not. So the words live in one place. The script that writes the hold builds it from the same phrase the page checks for. If someone edits the phrase, both sides change together, and a test catches it if they ever drift.

Each school can also switch the page off in its settings. The footer link and the sitemap entry follow the same switch, so a school that turns it off has no link pointing at a missing page.

## Three things worth stealing

1. **An empty list can be the correct output.** Then test that it is empty for the right reason, and say why on the page.
2. **When code reads text a person wrote, let the writer and the reader share one phrase.** Two copies of the same words will drift.
3. **Send a volunteer to the form with their role already picked.** One link that opens the panel and chooses "help review" is worth more than a paragraph of instructions.
