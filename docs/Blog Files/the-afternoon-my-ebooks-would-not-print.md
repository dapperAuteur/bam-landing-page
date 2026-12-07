<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   I Lost an Afternoon Turning My Own Ebooks Into PDFs. Now One Script Does It.
Slug:    the-afternoon-my-ebooks-would-not-print
Excerpt: My working library is a folder of markdown ebooks, each with a branded PDF beside it. The
         PDFs drifted out of date because nothing in the repo could make one, and on September 15
         every browser route to a PDF failed on my older Mac. The fix was one script, a freshness
         check, and a house rule that no agent hand-rolls a Chrome command again.
Tags:    Developer Experience, Playwright, PDF, AI Agents, Documentation, WitUS
PUBLISH ONLY AFTER: #162 "My Computer Ran Out of Room. It Was the Disk, Not the Memory."
         (it-was-the-disk-not-the-memory) is live, since this post links to it.
-->

# I Lost an Afternoon Turning My Own Ebooks Into PDFs. Now One Script Does It.

I keep a library of long documents for my app ecosystem: playbooks, plans, references, the blog ledger. Each one is a markdown file in a folder called `plans/playbook/`, and each has a PDF beside it with the WitUS header and footer. The PDFs are the copies I read away from the editor and the ones I hand to people. A sync script copies both into the admin library on witus.online.

That arrangement has one weak joint. The markdown changes all the time, because Claude edits it often. The PDF changes only when someone makes it change.

## The promise in the footer

On September 3, after a round of edits, four PDFs were out of step with their markdown. One ebook had been renamed to a new date, so its PDF was missing, and the PDF under the old name was still sitting there, stale and paired with nothing. The library index, the document that tells a reader what is current, had a PDF three weeks older than its text. One ebook's own footer said "PDF regenerated whenever this file changes." Nothing did that.

The reason was simple. Nothing in the repo could make a PDF. The drift had happened silently, twice.

The operator task written for it offered "the blunt manual equivalent":

```sh
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless --disable-gpu --no-pdf-header-footer \
  --print-to-pdf="plans/playbook/2026-09-03-witus-commercial-playbook.pdf" \
  "plans/playbook/2026-09-03-witus-commercial-playbook.md"
```

With its own warning: "Chrome will not style raw markdown, so this gives a plain-text-looking PDF." Its better suggestion was to port the PDF renderer from Learn.WitUS, my course platform, which already put a branded header and footer on every page.

## September 15

On September 15 I had four new ebooks and the stale ones to render. It took the afternoon, and every route failed in a different way.

- **Google Chrome would not run headless.** The installed Chrome, version 152, crashed on every headless launch. My Mac is an Intel machine on macOS 13.7.8.
- **Playwright would not install a browser.** `npx playwright install chromium` refused this version of macOS.
- **The one browser that ran printed the header in the wrong place.** An older Playwright headless-shell build was still in the cache, and it launched. But the header, which the Learn.WitUS renderer placed with CSS `position: fixed`, printed at the bottom of every page, on top of the text.

The Learn.WitUS script explained its choice in a comment: "headless Chrome, because it is already on every machine that would run this and it is the only engine that honours `position: fixed` as a repeated running header/footer". On my machine neither half helped. Chrome was installed and would not run. The engine that ran did not honor the header.

## One script

By 3:24 that afternoon the repo had `scripts/render-library-pdf.mjs`. It ported the Learn.WitUS renderer with three changes:

1. **Playwright drives the browser,** and the header and footer use Chromium's own print templates instead of fixed-position CSS. The templates land where they belong, and they give page numbers.
2. **The browser is found, not assumed.** First an environment variable, `LIBRARY_PDF_BROWSER`, if set. Then the newest cached Playwright headless shell under `~/Library/Caches/ms-playwright/`. Then Playwright's own default, which works on a supported OS once `npx playwright install chromium` has run.
3. **Markdown goes through a real parser,** `marked`, so nested lists, code blocks and long tables come out right.

The date printed on each PDF comes from the document's own "Written" or "Version" line, not the clock, so rendering the same file twice gives the same PDF.

It runs as three commands:

```sh
npm run check:pdf-freshness              # lists every .md newer than its .pdf; exits 1 if any
npm run library:pdf -- --all             # renders exactly those
npm run library:pdf -- plans/playbook/<file>.md
```

The freshness check is the part that fixes the drift. It needs no browser. It compares file times and names the stale ones. The library's update routine now says: run the check before you update the index.

## Why it is a rule and not only a script

A script helps only if the next session uses it. Ask an AI agent for a PDF and its reflex is to compose a browser command, the same kind the September 3 task suggested. On this machine every one of those commands fails, and each new session would spend its own afternoon finding out why.

So the commit that added the script also added a section to the repo's `CLAUDE.md`, the file every session reads first, on rendering library PDFs: use the repo script, never a hand-rolled Chrome call. It says what the script does, how it finds its browser, and what to do if a render fails: run the check first, since it needs no browser; then set `LIBRARY_PDF_BROWSER` to any Chromium that launches; then read the script's header comment, which records the whole diagnosis. The library index got a matching section, headed "How to render PDFs (added 2026-09-15, so this never costs an afternoon again)."

The rule has a quiet second half: do not delete that Playwright cache. It holds the only browser that renders on this Mac, and Playwright cannot download it again here. In October, when my disk filled up and I went through about 15 GB of tool caches, that was the one I left alone. That night is in [My Computer Ran Out of Room. It Was the Disk, Not the Memory.](/blog/it-was-the-disk-not-the-memory)

## The same lesson, for EPUBs

On October 27 I asked for EPUB copies of long documents, because I read long documents on an e-reader and a fixed PDF page reads badly on an e-reader's small screen. The tool for that is pandoc, and pandoc was not installed on this Mac.

So `scripts/render-library-epub.mjs` resolves pandoc the same way the PDF script resolves its browser: an environment variable, then `pandoc` on the PATH, then the pandoc binary that ships inside a Python package, fetched through `uv`. It also turns off pandoc's math mode, because the ebooks are full of dollar amounts and pandoc would read the text between two dollar signs as an equation. `npm run library:epub -- <file.md>` writes the EPUB beside the source.

## Still working

While I was writing this, I ran the freshness check. It listed one stale ebook. That is the system working as intended: the drift is visible, and fixing it is one command instead of an afternoon.

## If your agents make documents on your machine

- **Write down which browser works, and where it lives.** The agent can't know that your OS is too old for the current one.
- **Put the fallback order in the script, not in a chat.** An environment variable, then a known cache, then the default.
- **Check freshness separately from rendering.** A check that needs no browser runs even on the day rendering is broken.
- **Turn the lost afternoon into a rule in the file agents read first.** Otherwise the next session pays for it again.
