<!--
Draft for the bam-landing-page blog. Paste the body into app/admin/blog and use:
Title:   A Synopsis Only I Can Write
Slug:    a-synopsis-only-i-can-write
Excerpt: An AI drafts most of what waits on this blog. Starting now, every post opens with a
         short synopsis that I write myself, a label that says how much an AI did, and a
         preview I read before anyone else does. Here is why, how it works, and two problems
         I found and did not fix.
Tags:    BrandAnthonyMcDonald.com, Blog, AI Disclosure, Next.js, Structured Data, Learning in Public
authorship: "human-written-ai-drafted"
synopsisPlaceholder: "BAM writes this before publishing."
PUBLISH ONLY AFTER: (1) bam-landing-page task 144 (`feat/blog-preview-synopsis-authorship`) is merged AND the newest Production deploy of `main` is green, because the post describes the preview, the synopsis box and the label as working; (2) BAM has written this post's own synopsis in the editor's amber box, so the first post that explains the box carries one. Pick "Human written, AI drafted" in the editor. Re-read on the day: the "more than 220 drafts" count (ledger At a glance) and whether the body width or the unused grid card was fixed (task 144's two findings); if either was fixed, rewrite "Two things I found and did not fix". Links nothing.
-->

# A Synopsis Only I Can Write

More than 220 drafts are waiting to be published on this blog. An AI wrote the first draft of most of them. I pick the topic, check the facts, cut what is wrong and rewrite what does not sound like me. But until this week a reader had no way to tell which sentences were mine.

On December 9 I set a rule for my course platform, Learn.WitUS. In my words: "label sources found using ai and communicate that no ai sources were used. make this clear to all users." The courses now say which sources an AI search helped find, and they say plainly that no AI tool is ever cited as a source.

The blog needed the same honesty about the writing itself. So on December 13 it got four things.

## 1. A synopsis I write myself

Every post now has room for a short paragraph, up to 600 characters, that I write by hand. It sits above the post, after the picture, in an amber box labeled "Author's synopsis" with a small pen mark. It is never generated. If I have not written one, the box does not appear.

The synopsis also leads the post in the site's feeds. In `/feed.json` it comes before the excerpt, and in `/feed.xml` it opens the description. In the hidden data that search engines read, it is the post's `abstract`.

This post has one. It is the first.

## 2. A label that says what the AI did

Every post now carries one of three labels, with one plain sentence under it:

| Label | What the reader sees |
|---|---|
| AI written | An AI wrote this post; the author chose the topic, checked it, and published it. |
| Human written, AI drafted | An AI drafted this post; the author rewrote and edited it. |
| Human written, AI researched | The author wrote this post; an AI helped find and check the sources. |

The editor will not publish a post without a choice. If I click Publish with no label picked, it tells me so and scrolls to the choices. If something gets past the editor, the server refuses the save too. A draft can leave the label empty until it is ready.

The 30 posts already live have no label yet. They look the same as before. The first time I update one of them, the editor will make me pick.

This post says "Human written, AI drafted." That is the honest answer for most of what I publish here.

### The label in the data search engines read

Search engines and news tools read a block of structured data hidden in each page. That block has a field called `digitalSourceType`. Schema.org describes it as a code "indicating the nature of the digital source(s) for some CreativeWork" (Schema.org, n.d.), and the codes come from a list kept by the IPTC, a standards group for news media (International Press Telecommunications Council [IPTC], n.d.).

The IPTC list has two codes about generative AI:

- **trainedAlgorithmicMedia**, "Created using Generative AI."
- **compositeWithTrainedAlgorithmicMedia**, "Edited using Generative AI," which the list explains as "Augmentation, correction or enhancement using a Generative AI model" (IPTC, n.d.).

The first one fits a post labeled "AI written," so those posts get it. The second one describes an AI editing a person's work. My case is the reverse: an AI drafted and a person rewrote. Using that code would say something false, so the two "Human written" labels add no code at all. The page's author field already says who wrote them.

The three labels, their sentences, the 600-character limit and the rule that a published post must have a label all live in one file, `lib/blog/authorship.ts`. The editor, the server, the public page and both feeds read the same file, so they cannot drift apart.

## 3. A preview of the draft

Here is the bug I lived with. A draft answered "page not found" at its own address. That was on purpose, so nobody could read a post before it was ready. But it meant I could not read it either. The only way to see a draft was the editor's text box, as raw markup, with no pictures and no layout.

Now a draft has a preview at `/admin/blog/preview/<slug>`. The editor's Preview button saves the draft and opens it in a new tab. It is the same page the public will see, drawn by the same component, with the site's menu and footer, plus an amber bar at the bottom that says "Draft preview, not public."

I found a second problem while building it. On the public site, if a post's markup has an error the compiler cannot read, the page answers "not found." Nobody is told why. The preview shows the compiler's error message instead, so I can fix it before anyone sees the 404.

### Why a separate page

Next.js, the framework the site runs on, has a built-in way to do this called Draft Mode. It works by setting a cookie named `__prerender_bypass`, and while that cookie is on, "cached or pre-rendered content is bypassed" (Vercel, 2026).

My public post pages are cached: the site saves a copy for an hour so pages load fast. Draft Mode would have made that public page skip its saved copy for whoever holds the cookie. The check that the person is me would then live inside the public page, right next to the cache it switches off, and the cookie could outlast my login.

So I chose a separate page under `/admin`. It is never cached, for anyone. You must be signed in as the admin to reach it, and the page checks that again itself. It tells search engines not to index it. The public page did not change at all.

## 4. Picture sizes that come from the site

The editor now says what size each picture should be. The numbers are not guesses. They come from the styles that draw each picture, and the file `lib/blog/media-dimensions.ts` names the style behind every number:

- **The picture at the top of a post** is at most 896 pixels wide and 448 tall, and it is cropped to 2 to 1.
- **The featured card on the blog page** is 224 pixels tall and up to 592 wide, about 2.6 to 1.
- **The card a social network shows** is 1200 by 630.
- **A photo in the middle of a post** fills the column at its own shape, with no crop.
- **The photo carousel** is a 16 by 10 frame, served at most 768 pixels wide.

So the advice is: a featured image of 1600 by 900 (16 by 9), or 1200 by 630 for a perfect social card, with the subject near the middle; photos in the post at least 1600 pixels wide; carousel photos at 1600 by 1000. If I pick a featured image that is too small, too square or too wide, the editor shows a note. It never stops the save.

I wrote the numbers down from the code because of a rule I keep across all my apps: never present a guessed value as the right one. A guessed number that looks official is worse than no number. It tells you to fix something that was fine.

## Two things I found and did not fix

- **A card nobody uses.** The blog code has a grid card with a 176-pixel picture. No page imports it. The live blog page's category grid shows no pictures at all.
- **Text that runs wide.** The body of a post has no maximum width. On a wide screen, the words run the full width of the window minus 32 pixels, while the title and top picture stop at 896. Long lines are harder to read.

Both are written down for me to decide on. Neither was part of this change.

## What's next

I write the synopsis for each post before it goes live, starting with this one. Then I go back through the 30 live posts, one at a time, and give each one an honest label. If I had built the preview first, I would have read my drafts the way readers will, months sooner.

## References

International Press Telecommunications Council. (n.d.). *Digital source type* [Controlled vocabulary]. IPTC NewsCodes. Retrieved December 13, 2026, from https://cv.iptc.org/newscodes/digitalsourcetype/

Schema.org. (n.d.). *digitalSourceType*. Retrieved December 13, 2026, from https://schema.org/digitalSourceType

Vercel. (2026, June 2). *How to preview content with Draft Mode in Next.js*. Next.js documentation. https://nextjs.org/docs/app/guides/draft-mode
