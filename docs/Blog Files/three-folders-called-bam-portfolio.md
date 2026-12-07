<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   Three Folders Called bam-portfolio, and None of Them Is My Website
Slug:    three-folders-called-bam-portfolio
Excerpt: BrandAnthonyMcDonald.com lives in a repo called bam-landing-page. Three older folders on my
         machine are named bam-portfolio, and one still has my domain in a CNAME file. Why every
         one of my repos now opens with a paragraph that says which repo is which, and how the
         first version of that paragraph got its own facts wrong.
Tags:    AI Agents, Git, Developer Experience, Workflow, WitUS
-->

# Three Folders Called bam-portfolio, and None of Them Is My Website

The code for BrandAnthonyMcDonald.com lives in a repo called `bam-landing-page`. It is a Next.js app on Vercel, and its first commit is dated July 30, 2025.

On my machine there are also three folders with "bam-portfolio" in the name:

- `projects/bam-portfolio`, a static site. Its commits run from December 15, 2024 to January 22, 2025. It has its own GitHub remote and a `CNAME` file with my domain in it, created on December 15, 2024 in a commit called "Create CNAME."
- `cent/bam/bam-portfolio`, a Next.js version whose remote is named `bam-portfolio-ver0001`. Its last work, on April 27, 2026, is a commit titled "add these to bam-landing-page."
- `cent/bam/bam-portfolio-ver-0002`, a third attempt with a remote of its own.

None of them serves the site. To me that is obvious, because I built them. To an AI agent that opens a folder and reads what is there, a repo named after my portfolio, with my domain in a CNAME file, looks like my portfolio.

## How the wrong name got into a plan

In late April 2026 I was planning a launch sequence for my apps. FlashLearnAI was scheduled to go first, in the week of May 4. Its prep plan, dated April 27, listed what the rest of the ecosystem had to have ready. One line said the `/hire` and `/partner` forms on my site "must be live by May 1." The repo it named for my site was `projects/bam-portfolio`.

That is the static site from 2024. Nothing built there would ever reach the live domain. Forms written in that folder could pass every local check and still never appear on BrandAnthonyMcDonald.com, and the launch's calls to action would have fallen back to email.

The name had leaked into a second place. WitUS Inbox, the service that receives form submissions from all my apps, identifies each sender by a source slug. My site's slug had been `bam-portfolio`. The Inbox's forms inventory records that it was renamed to `bam-landing-page` on April 27, "to align with the repo dir name and eliminate divergence." One of the site's own planning notes still lists the old slug. Names travel, and they do not come back on their own.

## The paragraph

On the night of April 27, the site's own CLAUDE.md got an identity section. The next morning, the first version of my canonical rules file, the CLAUDE.md in the witus repo, opened with a section called "Ecosystem repo identity," and Work.WitUS got a copy the same day. The site's copy said that calling it "bam-portfolio" in plans and conversations was wrong. All three carried the same warning, and the canonical file still does:

> This mistake has been made more than once.

The idea is simple. An agent reads CLAUDE.md before it does anything in a repo. If the first thing it reads is which repo is which, the wrong folder gets caught before the first file is written, not after a week of work that never deploys.

## The warning was wrong too

The first version of that note also said `projects/bam-portfolio` was "a stray directory" that "exists from a prior misplaced `Write` call," and that "it is not a real repo."

That was a guess. On the night of April 27, an agent had written a CLAUDE.md into that folder. It opens with "This directory is NOT a real repo" and says the folder "was created accidentally by a prior Claude `Write` call." The agent found a folder it did not expect, assumed an earlier agent had created it by accident, and wrote the assumption down as fact. The note says nothing about git history. One `git log` would have shown commits going back to December 2024, and `git remote -v` a GitHub remote.

By the next morning the same claim was in the canonical note and in the copies in the site's repo and Work.WitUS. The site's copy told agents that anything written in the old folder "should be moved here or deleted." The note the agent left inside the old folder went further: everything in there "either needs to be moved into bam-landing-page/ or deleted." An agent that trusted those lines could have cleared out a real repo with real history on the strength of a sentence another agent made up.

On May 30 the note was corrected. The commit message says it plainly: the folder is "the RETIRED legacy static repo (real, with its own remote + CNAME), not 'an accidental Write / not a real repo', and must not be deleted on Claude's own initiative." The current note also tells agents not to repeat the old claim.

The file the agent left in the old folder is still there, untracked, still saying the wrong thing. It goes when the folder goes. I have decided to retire that repo; archiving it is still on my list.

## What the note says now

Every repo in my ecosystem gets its identity in three layers.

**A line written for that repo.** It sits at the top of the repo's CLAUDE.md and says which product this repo is. For `bam-landing-page` it starts with "This is the brandanthonymcdonald.com codebase" and names the retired repo in the same sentence.

**A shared section that every repo carries.** My shared rules live in one file in the witus repo, and a script writes them into 26 repos as a managed block. The block's first section is the identity note. It names the site's repo and the retired one, and adds a broader instruction: do not infer another app's URLs, routes, IDs, env names or database schema, and confirm them against that app's own code.

**A list of confusable names in the canonical file.** When a new product's name could be mistaken for something else, the canonical note gets a line. So far there is one, added November 1, 2026, for Fit T. Cent Assessments, which does movement assessments from a phone camera. Its line names six things it must not be confused with: Centenarian Coach (a different app, and home of the story of Fit T. Cent), cent-agility (timed drills), a certification course repo, a retired blogging repo, and two stale copies of the assessments repo sitting beside it on disk, one a folder whose name ends in "copy" and one a zip file.

Those stale copies are the `bam-portfolio` trap again. A folder that looks right and is not.

## Names inside the code

The same problem shows up in my registries. The witus repo keeps a product directory and a list of sign-in clients, and they use different slugs for the same product: FlashLearnAI is `flashlearnai` in one and `flashlearn` in the other. A script, `check-registries.mjs`, links the two through an explicit field and fails CI when they disagree. It also checks the roadmap registry against the list of repos and re-reads each local clone's GitHub remote. A remote is the one name a folder cannot fake.

## What I would tell someone running many repos with AI agents

- **Old folders are not inert.** An agent cannot tell retired from current by looking. Archive the repo on GitHub, and write "retired" in a file the agent reads first.
- **Write the identity line on day one.** One paragraph takes a minute. Finding out a plan named the wrong repo costs whatever was built there.
- **List the near misses by name.** "Don't confuse this repo" helps less than a list of the exact folders that are not this repo.
- **Make agents check git before they write a fact about a folder.** `git log` and `git remote -v` take a second. The first version of my warning skipped them and invented a history.
- **Let a script check the names it can.** A person reading two lists will miss a slug mismatch. A check that compares two files will not.
