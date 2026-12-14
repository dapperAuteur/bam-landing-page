import BlogPostWrapper from '@/components/blog/BlogPostWrapper'
import { authorshipDigitalSourceType } from '@/lib/blog/authorship'
import type { BlogPost } from '@/types/types'

// One rendering of a CMS post, shared by the public route (app/blog/[...slug]/page.tsx) and
// the admin draft preview (app/admin/blog/preview/[...slug]/page.tsx), so a preview is the
// page that will publish, not an approximation of it. The caller compiles the MDX (so it can
// decide what a compile failure means: 404 in public, an error box in preview) and passes
// the result as `rendered`.

export function buildArticleJsonLd(post: BlogPost, slug: string): Record<string, unknown> {
  const synopsis = (post.synopsis ?? '').trim()
  const digitalSourceType = authorshipDigitalSourceType(post.authorship)
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.description,
    // schema.org `abstract`: "An abstract is a short description that summarizes a
    // CreativeWork" (https://schema.org/abstract, read 2026-12-13). The author's synopsis is
    // exactly that.
    ...(synopsis ? { abstract: synopsis } : {}),
    datePublished: post.publishDate,
    dateModified: post.lastModified || post.publishDate,
    author: { '@type': 'Person', name: post.author || 'Brand Anthony McDonald' },
    publisher: { '@type': 'Person', name: 'Brand Anthony McDonald' },
    keywords: post.tags?.join(', '),
    url: `https://brandanthonymcdonald.com/blog/${slug}`,
    mainEntityOfPage: `https://brandanthonymcdonald.com/blog/${slug}`,
    ...(post.featuredImage?.url ? { image: post.featuredImage.url } : {}),
    // Only "AI written" has a clean IPTC code; see authorshipDigitalSourceType.
    ...(digitalSourceType ? { digitalSourceType } : {}),
  }
}

export default function BlogPostArticle({
  post,
  slug,
  rendered,
}: {
  post: BlogPost
  slug: string
  rendered: React.ReactNode
}) {
  const articleLd = buildArticleJsonLd(post, slug)
  return (
    <BlogPostWrapper post={post}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleLd) }} />
      {rendered}
    </BlogPostWrapper>
  )
}
