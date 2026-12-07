<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   My Idea Doc Came With Code. It Left a TODO Where the Upload Check Belonged.
Slug:    code-in-an-idea-doc-is-a-recommendation
Excerpt: I brought two product docs about 3D scans of real places to my AI builder. They came with
         code that looked ready to paste. A review against the real repository found the wrong
         table names, a syntax error, the wrong allowed site, and an upload route with a TODO where
         the permission check should be. Now code in an idea doc is a recommendation, never a paste.
Tags:    AI Agents, Code Review, Security, Product Specs, Wanderlust, WitUS
-->

# My Idea Doc Came With Code. It Left a TODO Where the Upload Check Belonged.

Some of my product ideas start in a long chat with an AI model. I talk through the idea, it writes a product spec, and I save the result as a document. Those documents go into a `plans/` folder, where Claude, the AI that builds my apps, can read them and turn them into a real plan.

The specs often come with code. Database tables, API routes, components, tests. It looks finished. That is the problem.

## Two documents about 3D scans

On November 28 I brought Claude two documents about Gaussian splats. A splat is a 3D scene built from many photos or video frames of a real place, something a visitor can move through on a phone instead of looking at one fixed 360-degree photo.

Both were for Wanderlust, my app for place-based lessons built on 360-degree tours (its repository still carries its older name, Wanderlearn). The first was a spec, version 1.1: three ways to capture a place (a 360 camera walking through, a drone flying orbits, or both), training on a rented cloud GPU, cleanup in SuperSplat, an open-source editor, then a new media type in the app, a 3D viewer, offline packs, a flat fallback image and analytics events. The second covered real estate: how to shoot a property, then code for a viewer, an upload route, an embed page for listing sites and a checker for listing text.

Claude did not start building. It read both documents against the actual repository, at the commit that was on `main` that day, and wrote down what held up and what did not.

## What held up

A fair amount did. Training the 3D model on a rented machine, so the app only receives the finished file, is right for my 2016 laptop. A required flat fallback image and a keyboard-operable list of stops matched how the app already treats its 360 lessons. Loading the viewer only in the browser matched how the app already loads its 3D globe. The functions the spec named really existed in the code. The capture advice (locked exposure, fixed white balance, slow steady walking) agreed with capture notes already kept in another of my repositories.

So the documents were not useless. The ideas were mostly good. The code was a different matter.

## What did not

**The table names were wrong.** The spec wrote to a table called `media`. The real table is `media_assets`. The real-estate upload route sent files to a storage provider the app does not use; that provider is written up as a fallback and was never built. The real-estate document invented its own `splat_assets` table with URL columns, while the app always refers to media by an id.

**The code had defects you would only find by reading it.** One line, `activeWaypoint?.target ??;`, is a syntax error. The listing-text checker assigned a list of matches to a field meant to hold text. Its own test expected 5 violations where the code would find 7, partly because one pattern also matched the domain inside an email address.

**The security settings were wrong.** The cross-origin setting, which tells browsers which other sites may call the app, allowed `https://witus.online`, my hub site, and not the app's own address. A header rule meant to stop other sites from framing the app's pages used a pattern that switched that protection off for any path containing the word "embed."

**And the upload route had no permission check.** The route that signs upload links to file storage had a `TODO` comment where the check for "is this person allowed to upload" belonged. Pasted as written, that route would ship without the check.

There was more that was not code. The documents stated outside facts with no source: listing-board rules, size budgets for a 4 GB graphics card. Neither said anything about the rules for flying a drone for paid work, though two of the three capture modes use one. The spec went straight to a three-phase build and skipped the one small test my existing plan for 3D views calls for first. It added PlayCanvas, a second 3D engine, to an app whose panorama viewer and globe both already run on three.js. It put real-estate features into an app whose job is lessons, when I have a separate real estate app for that. And Wanderlust's style guide says "No AI-generated content on Wanderlust," so whether a splat counts as measured or invented needed my ruling before anything was built.

## The rule

The same day I set the rule: the code in these documents is a recommendation, not something to paste. The repository's own rules (its style guide, its `CLAUDE.md` instructions file, the shared rules every one of my repos carries) win wherever a document disagrees.

In practice, that means three things when Claude turns one of these documents into a plan:

- Check every table, route, vendor and outside claim the document names against the repository and the rules first.
- Record the document as a source in the plan, not as a spec to follow.
- Rewrite any code from the repository's own patterns, using its real tables and its real permission checks.

It is not a shared rule yet. It lives in Claude's memory notes, and at the top of the plan built from these documents, which says: "Source docs (recommendations, not code to paste)."

## What came out instead

The plan that came out of the review is not a build. It is one proof of concept: capture one small place, train it on one rented GPU, clean it up on the laptop, and test it on two phones. Nothing ships to learners. No database change, no merge to `main`. It has seven pass-or-fail checks written before the test runs (quality, labor, cost, file size, load time, smoothness, and whether my laptop can do the cleanup), and two of the numbers are mine to set. It waits behind my ruling on the content policy. A fair "no" is an allowed result.

The good ideas from the documents are in the test or in the list of questions a real build would have to answer. None of their code is.

## Why code in a spec is harder to doubt

Code in a document looks finished in a way a paragraph never does. A paragraph that says "add an upload route" invites the question "how is it protected?" A code block with the route already written answers a question nobody asked, and the `TODO` sits in the middle of it looking like a small loose end.

Whatever wrote the spec was not reading my repository; the table names show that. It wrote plausible names, because plausible is what it had. An agent that pastes that code inherits every guess, and the guesses that matter most, like who is allowed to upload, are the ones that fail quietly.

If you draft product ideas with one AI and build with another, keep the two jobs apart. Take the idea. Rebuild the code from the repository you actually have.
