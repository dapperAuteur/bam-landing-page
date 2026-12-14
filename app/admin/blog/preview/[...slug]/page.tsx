import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth/authOptions'
import clientPromise from '@/lib/db/mongodb'
import { BLOG_DB, COLLECTIONS } from '@/lib/db/collections'
import { renderMdx } from '@/lib/mdx/render'
import BlogPostArticle from '@/components/blog/BlogPostArticle'
import DraftPreviewBanner from '@/components/admin/DraftPreviewBanner'
import type { BlogPost } from '@/types/types'

// Draft preview: an admin reads a draft at /admin/blog/preview/<slug>, rendered by the same
// component as the public route, with a banner and an edit link.
//
// Why a separate admin route and not Next draft mode: the public route is ISR-cached
// (revalidate = 3600) and answers notFound() for anything not published. Draft mode would
// make that same route bypass the cache for whoever holds the bypass cookie; the cookie
// outlives the admin session and the check that the holder is an admin would have to live
// in the public page, next to the cache it is defeating. This route is simpler to reason
// about: it is force-dynamic (never cached, for anyone), it sits under /admin (middleware
// requires role=admin; robots.txt disallows /admin; the page sends noindex), and it checks
// the session itself. Nothing about the public route changes.

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Draft preview | BAM Admin',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
}

interface PreviewPageProps {
  params: Promise<{ slug: string[] }>
}

type PostRow = BlogPost & { _id: { toString(): string }; status?: 'draft' | 'published' }

/**
 * The row with its _id (for the edit link). getPostBySlug strips _id and would also fall back
 * to the static registry, which has no draft to preview.
 */
async function getPostRow(slug: string): Promise<PostRow | null> {
  const client = await clientPromise
  const db = client.db(BLOG_DB)
  const row = await db.collection(COLLECTIONS.blogPosts).findOne({ slug })
  return (row as PostRow | null) ?? null
}

export default async function BlogPreviewPage(props: PreviewPageProps) {
  // Same gate as the admin API routes, repeated here on purpose: middleware coverage is a
  // config line, and a page does not inherit any layout's check.
  const session = await getServerSession(authOptions)
  if (!session?.user?.id || session.user.role !== 'admin') notFound()

  const params = await props.params
  const slug = params.slug.join('/')
  const row = await getPostRow(slug)
  if (!row || !row.content) notFound()

  const { _id, ...post } = row
  const status: 'draft' | 'published' = post.status === 'published' ? 'published' : 'draft'
  const editHref = `/admin/blog/posts/${_id.toString()}/edit`

  let rendered: React.ReactNode
  try {
    rendered = await renderMdx(post.content as string)
  } catch (error) {
    // In public this is a 404 (renderMdxSafe). Here the author needs the reason.
    const message = error instanceof Error ? error.message : String(error)
    rendered = (
      <div className="container-max my-10">
        <div className="max-w-4xl mx-auto rounded-xl border border-red-300 bg-red-50 p-6 text-red-900">
          <h2 className="text-lg font-semibold">This post&apos;s MDX does not compile</h2>
          <p className="mt-2 text-sm">
            Published, it would answer 404. Fix the content in the editor and preview again.
          </p>
          <pre className="mt-4 overflow-x-auto whitespace-pre-wrap rounded-md bg-white p-3 text-xs text-red-800">{message}</pre>
        </div>
      </div>
    )
  }

  return (
    <>
      {/* Same wrapper classes as app/blog/layout.tsx, which this route does not inherit. */}
      <main className="pt-8 px-4 md:pt-16 pb-16">
        <BlogPostArticle post={post as BlogPost} slug={slug} rendered={rendered} />
      </main>
      <DraftPreviewBanner editHref={editHref} status={status} />
    </>
  )
}
