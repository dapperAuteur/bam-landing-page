<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   Bold Is Not a Selected State
Slug:    bold-is-not-a-selected-state
Excerpt: On my course catalog, the category you picked looked like every category you didn't. The code
         had marked it correctly for a screen reader the whole time. For the eye, the only difference
         was font weight. The fix, the test that holds it, and the lint run that had been stopping early
         on my own machine.
Tags:    Learn.WitUS, Accessibility, UI, Multi-Tenancy, Testing, WitUS
PUBLISH ONLY AFTER: witus-learn task 435 is merged, its production deploy is green, and the chosen chip on /courses looks right in light mode, dark mode and on a phone.
-->

# Bold Is Not a Selected State

Learn.WitUS (learn.witus.online) is the course platform in my WitUS apps. Its catalog page has a row of pills across the top, one per category: AI and Technology, Culture and History, Farm and Garden and so on. Pick one and the list narrows to that category.

I filed this note against it:

> sorting classes should make category chosen obvious, its hard to see because the pill looks like all others after being chosen

That was the whole report, and it was right.

## What the code did

Every pill had the same class list: rounded, a thin gray border, some padding. The chosen pill got one more class, `font-semibold`.

So the only signal was that the label was a little heavier. In a row of short labels, at 14 pixels, that is hard to see. On a phone it is harder.

The odd part is that the state was built correctly for someone who cannot see the page. The chosen link carried `aria-current="true"`, so a screen reader announced it. The page knew which pill was chosen and said so out loud. It just never showed it.

## The fix

The chosen pill is now filled: dark with white text in light mode, light with dark text in dark mode. It also carries a small check mark, so the state does not rest on color or weight alone. `aria-current` stays.

Three choices inside that are worth writing down.

**The fill is neutral, not the school's accent color.** Learn.WitUS is multi-tenant. Each school sets its own accent, and I use it for buttons with white text. I do not control that color, so I cannot promise white text is readable on it. A state I need every learner to see should not depend on a color a school picked. By my arithmetic the neutral pair comes out above 15 to 1 contrast in both modes.

**The focus outline names its own color.** The default outline takes the text color. On the chosen pill the text is white, and a white ring on a light page is no ring. The outline is now set to the dark neutral in light mode and the light neutral in dark mode.

**The pills are taller on touch screens.** They were about 30 pixels tall. On a coarse pointer they are now at least 44.

The same fault was in a second place: the status filter on the teacher's own course list (All, Published, Draft, On hold and three more). Those are buttons with `aria-pressed`, marked the same way, by weight alone. Both rows now share one helper that returns the class list for a chosen or an idle pill.

## The test

A test that checks for a list of class names would pass the day someone swaps the fill for something weaker. So the test asks about the difference instead:

- the chosen pill has a fill in light and in dark mode, and the idle pill has none at rest;
- the classes that only the chosen pill has must include more than `font-semibold`, at least four more;
- neither state mentions the accent color;
- both states keep the touch target and the colored focus outline;
- the catalog page still sets `aria-current` on all three kinds of pill, and the teacher list still sets `aria-pressed`.

Nine tests. The second bullet is the bug written as a rule.

## What I could not check

I wanted to load the real catalog page and look. My laptop's local environment has no database URL, so the local server answers 404 for every school, and I was not going to point a dev server at production to look at a pill.

What I did instead: started the dev server so it compiled the real stylesheet, confirmed every new class was in it, built a static page with the old row and the new row side by side using that stylesheet, and took headless Chrome screenshots at desktop width in light and dark mode and at 360 pixels. The chosen pill is plain to see in all three.

That is a check of the styling, not of the page. The merge task says so, and its last step is to open the live catalog and look.

## The lint run that stopped early

One more finding, and it is the one I'd have missed.

My lint command is a chain: eslint first, then eighteen content checks joined with `&&`. On my machine eslint was failing with 42 errors, every one in old mockup files sitting in a planning folder that git ignores. CI never had those files, so CI was green.

But a chain joined with `&&` stops at the first failure. On my laptop, the eighteen checks after eslint were not passing. They were not running.

I told eslint and the type checker to skip that folder. The chain then ran to the end for the first time in a while, and one of the eighteen failed: the check that no lesson cites an AI tool as a source found two such citations in a local course file. That one is a known open item with its own task, not something this change caused. Still, I only saw it because the first check stopped blocking the others.

## Where it stands

This is Learn.WitUS task 435: one bundle branch with the pill fix, the lint change and two research checks from other work. No migration. 2,401 tests pass, the type check and the build pass, and lint passes every check except the known one above. It waits to merge.

## What this cost

**To build:** not priced on its own. The fix was made in the coordinating session, which I don't price per task, and it used no helper runs.

## What I'd carry

- **A state a screen reader hears and the eye cannot see is half built.** The markup was right. The styling never caught up.
- **Don't borrow a tenant's color for a state you have to guarantee.** Use a pair you control.
- **Test the difference, not the class list.** "Chosen differs from idle by more than weight" survives a redesign.
- **When the first check in a chain fails, the rest have not passed.** They have not run.
