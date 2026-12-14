import { PenLine } from 'lucide-react'
import { authorshipExplanation, authorshipLabel, isAuthorship } from '@/lib/blog/authorship'
import type { BlogPost } from '@/types/types'

// The human-written block above a post's body: the author's synopsis, then the authorship
// disclosure. Visibly distinct from the MDX prose (amber rule and tint) with a pen glyph and
// the words "Author's synopsis", so a reader knows which part BAM wrote himself. The glyph
// is decorative; the words carry the meaning. Renders nothing when the post has no synopsis;
// the byline shows the disclosure alone in that case (BlogPostWrapper).

export default function AuthorSynopsis({ post }: { post: Pick<BlogPost, 'synopsis' | 'authorship'> }) {
  const synopsis = (post.synopsis ?? '').trim()
  if (!synopsis) return null
  const authorship = isAuthorship(post.authorship) ? post.authorship : null

  return (
    <section aria-labelledby="author-synopsis-heading" className="bg-white">
      <div className="container-max">
        <div className="max-w-4xl mx-auto mt-8">
          <div className="rounded-r-xl border-l-4 border-amber-400 bg-amber-50 px-5 py-4 sm:px-6">
            <h2
              id="author-synopsis-heading"
              className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-amber-900"
            >
              <PenLine className="h-4 w-4" aria-hidden="true" />
              Author&apos;s synopsis
              <span className="sr-only">, written by the author, not by AI</span>
            </h2>
            <p className="mt-2 whitespace-pre-line text-base leading-relaxed text-gray-800">{synopsis}</p>
            {authorship && (
              <p className="mt-3 text-sm text-amber-950">
                <span className="font-semibold">Authorship: {authorshipLabel(authorship)}.</span>{' '}
                <span className="text-gray-700">{authorshipExplanation(authorship)}</span>
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

/**
 * The disclosure alone, for the byline of a post that has no synopsis. One line: the label,
 * then the plain-words explanation.
 */
export function AuthorshipByline({ authorship }: { authorship: BlogPost['authorship'] }) {
  if (!isAuthorship(authorship)) return null
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1">
      <PenLine className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
      <span className="font-medium text-gray-700">{authorshipLabel(authorship)}.</span>
      <span>{authorshipExplanation(authorship)}</span>
    </span>
  )
}
