<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   My Tasting Journal Is Built From the Lessons, and a Test Keeps It That Way
Slug:    the-tasting-journal-is-built-from-the-lessons
Excerpt: I made a printable tasting journal for Better Vice Club's tasting courses. Its one rule is that it
         teaches nothing the courses do not, so every grid is copied from a lesson, and a test fails the day
         a lesson and the journal disagree.
Tags:    Learn.WitUS, Better Vice Club, Course Design, Tasting, Ebooks, Learning in Public
PUBLISH ONLY AFTER: witus-learn task 478 is merged with a green Production deploy and BAM has read the journal (task 479), because the post describes the book as built and checked. The post does not say where to get the PDF; if BAM has decided where it lives by publishing day, add one line saying so. Re-read the page counts on the day (`pnpm journal:build` prints them). Never mention money, membership or a co-op. BAM writes the synopsis.
-->

# My Tasting Journal Is Built From the Lessons, and a Test Keeps It That Way

Better Vice Club, the tasting school on my course platform, has four courses that teach a tasting grid: How to Taste Anything, and the Coffee, Chocolate and Wine Tasters. A grid is the order you notice things in. How to Taste Anything's has seven steps: look, sniff, taste, breathe out, feel, notice the finish, and only then conclude, with one sentence of description and, kept apart from it, how much you liked it.

A learner who tastes away from the screen needs somewhere to write that down. So I made a printable journal: half-letter pages, an entry page for each subject, and an "anything else" section for honey, apples, olive oil or a new tea, using the seven-step grid from How to Taste Anything. It came out at 80 pages. Wine is a separate 32-page insert, because the Wine Taster is for readers 21 and older and the journal follows the same line.

## The rule: the journal teaches nothing the courses do not

A worksheet written beside a course drifts away from it. Someone tidies a heading in the lesson, nobody touches the worksheet, and a year later the two teach different orders.

So the journal is not written beside the lessons. Every grid in it is copied from the lesson that teaches it, in that lesson's order and words, and the journal names the lesson on its last page. A test reads the lesson text and checks each step of the journal's grid against it. If I change a lesson's grid and forget the journal, the build goes red until I bring the journal along.

The same layout will become the journal inside the app. One file defines the boxes. The printed book shows them as blank lines and scales; the app will show them as fields. Someone who starts on paper and moves to the app should find the same boxes in the same order.

## The words I took out

My first draft gave the 1-to-9 liking scale words at each end and in the middle. They read well. They were also mine: How to Taste Anything gives that scale no words at all. The rule cut them.

The coffee scale kept its words. The coffee lesson prints them, "extremely low", "neither high nor low" and "extremely high", because the cupping form it teaches from uses them. Same journal, two scales, one labeled and one bare, each matching its lesson.

## A book that refuses to ship a broken page

A fill-in book is fixed boxes on a fixed page, so there is no ebook edition that reflows; the journal is a PDF. That makes overflow the failure a reader would notice first: a box pushed off the bottom of a page they meant to write on. The build measures every page and refuses to finish if anything spills over. It also refuses an em dash or one of the phrases I treat as signs of machine writing, the same checks my courses run.

It is not out yet. I read it first.

## Three things worth stealing

1. **Build the worksheet from the lesson, then test the link.** A copy nobody checks is a second course.
2. **Do not add labels your source does not give.** A scale with words the lesson never taught is a small lie that reads well.
3. **Make the build refuse what a reader would notice.** An overflowing page is a bug the reader finds with a pen in hand.
