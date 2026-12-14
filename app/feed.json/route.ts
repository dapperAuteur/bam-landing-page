import { getAllBlogPosts } from '@/lib/blogData'
import { feedAuthorship, feedItemText, feedSynopsis } from '@/lib/blog/feed-text'

// JSON Feed 1.1 companion to /feed.xml — same unified data source, same ISR cadence.
// Item text is the author's synopsis (when written) followed by the excerpt. The authorship
// disclosure and the bare synopsis ride in `_bam`, the spec's slot for publisher extensions
// (JSON Feed 1.1 "Extensions": custom objects, names starting with an underscore).
export const revalidate = 3600

const baseUrl = 'https://brandanthonymcdonald.com'

export async function GET() {
  const posts = await getAllBlogPosts()

  const ordered = [...posts].sort(
    (a, b) => new Date(b.publishDate).getTime() - new Date(a.publishDate).getTime(),
  )

  const feed = {
    version: 'https://jsonfeed.org/version/1.1',
    title: 'Brand Anthony McDonald: Blog',
    home_page_url: `${baseUrl}/blog`,
    feed_url: `${baseUrl}/feed.json`,
    description:
      'Essays by Brand Anthony McDonald on longevity, athletics, software, and the WitUS ecosystem.',
    language: 'en-us',
    authors: [{ name: 'Brand Anthony McDonald', url: baseUrl }],
    items: ordered.map((post) => {
      const text = feedItemText(post)
      const synopsis = feedSynopsis(post)
      const authorship = feedAuthorship(post)
      return {
        id: `${baseUrl}/blog/${post.slug}`,
        url: `${baseUrl}/blog/${post.slug}`,
        title: post.title,
        summary: text,
        content_text: text,
        date_published: new Date(post.publishDate).toISOString(),
        tags: post.category ? [post.category] : undefined,
        ...(synopsis || authorship
          ? { _bam: { ...(synopsis ? { synopsis } : {}), ...(authorship ? { authorship } : {}) } }
          : {}),
      }
    }),
  }

  return new Response(JSON.stringify(feed, null, 2), {
    headers: {
      'Content-Type': 'application/feed+json; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
