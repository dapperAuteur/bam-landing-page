# Managing the Blog (MDX CMS)

> **Heads up — the old workflow is gone.** Blog posts used to be hand-built React
> components at `app/blog/<slug>/page.tsx` registered in `lib/blogData.ts`. That
> per-folder approach has been replaced by a unified **MDX CMS**: posts are authored
> in the admin, stored in MongoDB (`blog_posts`), and rendered from the database.
> You no longer create folders or edit `lib/blogData.ts` to publish a post.

## How it works now

- **One collection.** Every post lives in `blog_posts` (`contentSource: 'cms'`).
  `lib/blogData.ts` (`getAllBlogPosts()`) is the single read source; it still merges a
  handful of legacy static entries, but new posts are CMS rows.
- **One route.** `app/blog/[...slug]/page.tsx` serves posts. It renders MDX with
  `@mdx-js/mdx` through a **closed component registry** (`lib/mdx/registry.tsx`):
  `<Chart>`, `<Carousel>`, `<CodeBlock>`, `<YouTubeEmbed>`, `<SeriesTableOfContents>`,
  plus styled base elements. Output is **ISR-cached** (`revalidate = 3600`).
- **One article component.** `components/blog/BlogPostArticle.tsx` renders a post (hero,
  synopsis block, JSON-LD, MDX body) for both the public route and the admin draft
  preview, so the preview is the page that will publish.
- **Component props must be serializable.** Anything you pass to a registry
  component (e.g. `<Chart>` options) crosses the server→client boundary, so **no
  function callbacks** — use plain data only.

## Add or edit a post

1. Go to **`/admin/blog/posts`** (admin login required) and click **New post**
   (or **Edit** an existing one). Fuzzy-search by title/slug/category to find posts.
2. Write **Your synopsis (human-written)** in the amber box at the top, and pick the
   **Authorship disclosure** (see below). The synopsis is the part you write yourself,
   every time; the disclosure is required before publish.
3. Fill in the metadata (title, slug, category, tags, excerpt, publish date,
   featured) and write the body in **MDX** in the editor.
4. Insert media with the editor buttons — **Insert photo / Insert carousel / Set
   featured image** — which pull from the central photo library (`/admin/photos`).
   The size hints beside each button come from how the site renders (see Media sizes).
5. Click **Preview** to read the draft as it will publish, in a new tab. Save as
   **draft** to keep it hidden, or **publish** to make it live. Saving
   revalidates `/blog`, the post URL, and the feeds immediately.

## Preview a draft

A draft answers 404 at its public URL, as it always has. To read it as the public will,
open **`/admin/blog/preview/<slug>`**: the editor's **Preview** button opens it in a new
tab (saving the draft first when the form has unsaved changes), and the posts list shows
**Preview** instead of **View** on every draft. The page is the public post, site chrome
included, plus a fixed amber bar at the bottom ("Draft preview, not public") with an
**Edit post** link. If the MDX does not compile, the preview shows the compiler's message
where the public page would answer 404.

How it stays private: the route is under `/admin` (the middleware requires an admin
session and `robots.txt` disallows `/admin`), it is `force-dynamic` (never ISR-cached,
for anyone), it sends `noindex, nofollow`, and the page checks the session again itself.
Nothing about the public route or its cache changes. This was chosen over Next draft mode
because draft mode makes the public route bypass its cache for whoever holds a cookie that
outlives the admin session; a separate admin route has no such state.

A **published** post also has a preview page (the same page as the live URL, rendered
fresh). The Preview button will not save a published post, because saving it would
publish the edits: click **Update (published)** first.

## Synopsis and authorship

Two fields on every post, both human-written and both shown to readers:

- **`synopsis`** (text, up to 600 characters). BAM's own paragraph about the post. On the
  public page it renders above the body, after the hero, in an amber block labelled
  **Author's synopsis** with a pen glyph (the words carry the meaning; the glyph is
  decorative). In `/feed.json` it comes before the excerpt in `summary` and
  `content_text`, and alone in `_bam.synopsis`; in `/feed.xml` it opens the item
  `<description>`. In the Article JSON-LD it is the schema.org `abstract`.
- **`authorship`** (one of three values). Shown at the end of the post, after the body and
  its References section, under a small **Authorship** heading, as the label plus one plain
  sentence (it sat inside the synopsis block until 2026-12-13; BAM moved it: the synopsis is
  his words, the disclosure is about the whole post):

  | Stored value | Label | Shown to readers |
  |---|---|---|
  | `ai-written` | AI written | An AI wrote this post; the author chose the topic, checked it, and published it. |
  | `human-written-ai-drafted` | Human written, AI drafted | An AI drafted this post; the author rewrote and edited it. |
  | `human-written-ai-researched` | Human written, AI researched | The author wrote this post; an AI helped find and check the sources. |

  **Publish** and **Update (published)** refuse to save without a choice (the editor says
  so and scrolls to the radios; the API answers 400 as a second gate). A **draft** may leave
  it empty. Posts from before December 2026 have `null` and render exactly as before;
  the first time one is updated from the editor, a choice is required. Drafts imported from
  `docs/Blog Files/` (`scripts/import-drafts.mjs`) arrive with no synopsis and no
  disclosure. `/feed.json` carries the disclosure as `_bam.authorship` (value, label,
  explanation); `/feed.xml` ends the description with "Authorship: <label>." The JSON-LD
  adds `digitalSourceType: TrainedAlgorithmicMediaDigitalSource` for **AI written** only;
  the two human-written values map to no IPTC code, so they add nothing there.

The values, labels, sentences, limit and validation live in one module,
`lib/blog/authorship.ts`; the editor, the API routes, the public page and the feeds all
import it.

## Media sizes

The numbers in the editor's hints are derived from the rendering classes, not guessed, and
live with their sources in `lib/blog/media-dimensions.ts`:

| Where | Renders at | Source |
|---|---|---|
| Post hero | up to 896 by 448 px, `object-cover` (crops to 2:1) | `BlogPostWrapper.tsx` `max-w-4xl`, `max-h-[28rem]` |
| Featured card (`/blog`) | 224 px tall, up to 592 px wide (about 2.6:1) | `FeaturedPost.tsx` `h-56`, two columns in `max-w-7xl` |
| Social card | 1200 by 630 px | `app/api/og/route.tsx`; a post with a featured image uses that image instead |
| Inline photo | full column width, natural ratio, no crop | `lib/mdx/registry.tsx` `img`; the column has no max-width |
| Carousel | 16:10 frame, letterboxed, served at most 768 px wide | `PhotoCarousel.tsx` `aspect-[16/10]`, `object-contain`, `sizes` |

So: **featured image** 1600 by 900 px (16:9), or 1200 by 630 px for a perfect social
card, subject near the middle; **inline photos** at least 1600 px wide, any ratio;
**carousel** 1600 by 1000 px (16:10). When the picked featured image has a known size
(saved with the pick from the photo library) and is far from this (smaller than the hero,
squarer than about 1.45:1, or wider than 2.6:1), the editor shows a note; it never blocks
the save. Change the rendering and change the constants module in the same commit.

## What happens on publish

- The post appears at `/blog/<slug>`, in `/blog`, the sitemap, and `/feed.xml` +
  `/feed.json` — all from the same data layer, no extra steps.
- On a post's **first** draft→published transition, the **WitUS Outbox** trigger
  fires *coming-soon social drafts* (LinkedIn/Twitter/Bluesky) for your review — it
  does **not** auto-post. Re-publishing an existing post does not re-fire. (Requires
  the `OUTBOX_*` env + `OUTBOX_TRIGGER_ENABLED`; admin bypasses the kill-switch.)

## Migrating an old folder-based post (rare)

Legacy JSX posts were converted with `scripts/import-static-mdx.mjs` (reads
`scripts/migrations/<slug>.mdx`, creates/updates a published CMS row) and then their
`app/blog/<slug>/` folder was deleted so the `[...slug]` MDX route serves them.
Concrete folders still take routing priority over `[...slug]`, so **delete the folder
after** the CMS row exists. Almost all posts are already migrated; you shouldn't need
this for new content.

## Where things live

| Concern | File |
|---|---|
| Read/merge all posts | `lib/blogData.ts` (`getAllBlogPosts`) |
| Render route | `app/blog/[...slug]/page.tsx` |
| Shared article (public + preview) | `components/blog/BlogPostArticle.tsx` · `components/blog/AuthorSynopsis.tsx` |
| Draft preview | `app/admin/blog/preview/[...slug]/page.tsx` · `components/admin/DraftPreviewBanner.tsx` |
| Synopsis + authorship values and validation | `lib/blog/authorship.ts` |
| Media size recommendations | `lib/blog/media-dimensions.ts` |
| MDX engine / registry | `lib/mdx/render.tsx` · `lib/mdx/registry.tsx` |
| Admin editor | `components/admin/MdxBlogEditor.tsx` · `app/admin/blog/posts/` |
| Save/CRUD API | `app/api/admin/blog/posts/route.ts` · `[id]/route.ts` |
| Feeds | `app/feed.xml/route.ts` · `app/feed.json/route.ts` · `lib/blog/feed-text.ts` |
| Outbox trigger | `lib/outbox-trigger.ts` · `lib/blog/caption.ts` |
