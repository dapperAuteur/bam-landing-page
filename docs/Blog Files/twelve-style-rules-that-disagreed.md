<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   Twelve Style Rules That Disagreed, and the One File That Wins
Slug:    twelve-style-rules-that-disagreed
Excerpt: My apps each had their own style guide, and an AI agent follows whichever one is in
         front of it. In July I merged them into one UI, UX and developer standard and found
         twelve rules that contradicted each other. The file settles every argument now. It
         has not changed the old code, and the count of files that still break it shows why.
Tags:    Style Guides, React, Tailwind, Accessibility, AI Agents, Developer Experience, WitUS
PUBLISH ONLY AFTER: four-links-in-a-menu-sign-in-stays is live (this post links it).
-->

# Twelve Style Rules That Disagreed, and the One File That Wins

My apps were built over many months, by different AI agents, in different sessions. Each repository picked up its own guidance along the way: a `STYLE_GUIDE.md` here, a `CONTRIBUTING.md` there, and a `CLAUDE.md` in almost all of them, the file an agent reads before it starts work.

An agent does what the document in front of it says. Open the FlashLearnAI repository and its component guide shows components typed with `React.FC`, exported with `export default`, using CSS Modules for any custom styles, and organized by Atomic Design. Open Shop.WitUS and its guide says "Named exports only." Same agent, same week, two styles, and both are following the guide.

On July 4, 2026, I asked for the scattered UI, UX and developer rules to be consolidated into one best-of set. The result is `docs/shared-ui-ux-dx.md` in my witus repository. The harvest read every repo's style guide, contributing guide and agent instructions and found twelve rules that disagreed across repos.

## The twelve

The standard lists each one with its winner, and names the losing version so an agent recognizes legacy code when it sees it:

1. **Exports.** Named exports only, `export default` only where Next.js requires it for pages and layouts, and plain `function` declarations, no `React.FC`. (Legacy: the FlashLearnAI UI doc and Fly.WitUS.)
2. **Where components live.** Next to the route that uses them, server components by default, promoted to a shared folder only when two or more routes use them. (Legacy: Atomic Design in FlashLearnAI.)
3. **Styling.** Tailwind utilities only. No custom CSS files, no CSS Modules.
4. **Dark mode.** Required through the system setting, and contrast-checked. A manual toggle is each product's choice.
5. **Neutrals.** `slate-*`, never `gray-*`. The standard says why: "the most common contrast bug is `text-gray-*`."
6. **Copy.** No em or en dashes in user-facing copy and docs, a short list of banned stock words, and brand capitals kept (WitUS, RideWitUS, CentenarianOS, FlashLearnAI). (Legacy: RideWitUS allowed em dashes "sparingly.")
7. **File names.** `kebab-case.tsx` files holding `PascalCase` components. (Legacy: PascalCase file names in three repos.)
8. **Component size.** A soft cap of 300 lines.
9. **Types.** No `any`, no non-null `!`. Use `unknown` and narrow it.
10. **What an API returns.** `{ ok: true; data }` or `{ ok: false; error; code }`, and never throw to a client component. (Legacy: `{ data } | { error }` in Tour Manager.)
11. **Commits.** Conventional Commits, with a fixed list of allowed types.
12. **Comments.** Explain why, not what.

None of these is the only right answer. Plenty of good teams use default exports or gray. The value is that there is one answer, so code an agent writes in one repo looks like code it wrote in another, and a fix I learn in one app (like the gray contrast bug) applies everywhere.

## The rule about the rules

The most important line in the file is not one of the twelve. It is this: "When a repo's local `STYLE_GUIDE.md` disagrees with this file, **this file wins** and the local one should be reconciled on next touch."

Without that line, an agent that reads both the standard and an old local guide has to guess. With it, the conflict has a written answer. Every one of the 26 repositories on my shared-rules list carries a managed block in its `CLAUDE.md` that points at the standard and says: "Read it before writing UI or API code."

## The standard got its own facts wrong

The first version described two older apps, CentenarianOS and Work.WitUS, as running Jest for tests. On October 5 a session checked each repo's `package.json` on its main branch. Neither had Jest installed. Both ran Node's built-in test runner, and CentenarianOS added a Playwright accessibility suite. The same check found Tour Manager on Vitest, not Jest, and Fly.WitUS already on Neon and Drizzle, not the stack the file listed for it.

The survey that built the standard had grouped repos by lineage and written the group's label onto each member. A standard that states facts about code has to be checked against the code, the same as anything else.

## It grows when something breaks

The marker at the top still says version 1, but the file has grown since July. Three of the additions came from things I found or asked for:

- **October 16: the Sign in control.** witus.online shipped from May 13 to October 16 with "Apps" in the spot where "Sign in" belonged, and I reported it twice as no login button. Now every public header shows a link named exactly "Sign in," and the rule says each app keeps a smoke test that fails if it disappears. witus.online has one; several of my apps still don't. The full story is in [At 320 Pixels, Four Links Went Into a Menu. Sign In Stayed Out.](/blog/four-links-in-a-menu-sign-in-stays)
- **November 5: error pages keep the app shell.** The day before, I had found apps whose 404 and 500 pages dropped the header and footer, a dead end for a visitor. Now a 404 or 500 page renders the normal header and footer, so a lost visitor can still sign in or get home.
- **November 6: every 4xx and 5xx is handled.** A 401 sends you to sign in and back, a 429 says to wait, and a vendor's raw error never reaches the screen.

## What one file did not do

One file settled every argument. It did not change a single line of old code. "Reconciled on next touch" means a file gets fixed only when someone happens to edit it for another reason.

So I counted. In my local copy of each repository's main branch on December 7, 9 of the 26 repositories still have files using `gray-*` color classes, about 1,000 files in all. CentenarianOS alone has 518. The repository behind this blog has 146. `React.FC` appears in 11 files across three repos. And the old FlashLearnAI component guide, with its `React.FC` examples and its advice to use CSS Modules for custom styles, is still in that repository, still readable by any agent that opens it.

The rules hold where a check stands behind them, and only there. On witus.online, the Sign in link has a smoke test. The dash ban has a checker, though only for blog drafts like this one. The gray rule has nothing, and it shows.

## What I would tell someone running many projects with AI agents

- **Collect your guides before they collect you.** Every repo's style guide, contributing guide and agent instructions, in one pass. List where they disagree.
- **Pick a winner for each conflict and name the loser.** Naming the legacy pattern lets an agent recognize old code instead of copying it.
- **Write down which document wins.** One sentence prevents a guess on every task.
- **Check the standard's facts against the code.** A survey's summary is a claim.
- **Delete or mark the superseded guides.** A losing guide left in a repo is still an instruction to whoever reads it first.
- **Count, then check.** A rule without a check is a preference. Count how many files break it, then decide which rules earn a lint step.

The next step for me is the last one: a check for `gray-*` and `React.FC` that runs in each repo's lint, and a one-line notice at the top of every superseded guide that points to the standard.
