import { PenLine } from 'lucide-react'
import { authorshipExplanation, authorshipLabel, isAuthorship } from '@/lib/blog/authorship'
import type { BlogPost } from '@/types/types'

// The two human-written parts of a post, in the two places readers expect them:
//
//   - AuthorSynopsis: the author's synopsis above the body. Visibly distinct from the MDX
//     prose (amber rule and tint) with a pen glyph and the words "Author's synopsis", so a
//     reader knows which part BAM wrote himself. Renders nothing when the post has no
//     synopsis.
//   - AuthorshipNote: the authorship disclosure at the end of the post, after the body and
//     its References section, where a reader looks for how a piece was made. Until
//     2026-12-13 it sat inside the synopsis block (or beside the byline when there was no
//     synopsis); BAM moved it: the synopsis is his words, the disclosure is about the post
//     as a whole, so it closes the post.
//
// The glyph is decorative; the words carry the meaning.

export default function AuthorSynopsis({ post }: { post: Pick<BlogPost, 'synopsis'> }) {
  const synopsis = (post.synopsis ?? '').trim()
  if (!synopsis) return null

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
          </div>
        </div>
      </div>
    </section>
  )
}

/**
 * The authorship disclosure that closes a post: the label, then the plain-words explanation.
 * Rendered by BlogPostWrapper after the MDX body, so it follows the References section.
 * Renders nothing for posts from before the field existed (null).
 */
export function AuthorshipNote({ authorship }: { authorship: BlogPost['authorship'] }) {
  if (!isAuthorship(authorship)) return null
  return (
    <aside aria-labelledby="authorship-heading" className="mt-12 border-t border-gray-200 pt-5">
      <h2
        id="authorship-heading"
        className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-600"
      >
        <PenLine className="h-4 w-4 text-amber-700" aria-hidden="true" />
        Authorship
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-gray-700">
        <span className="font-semibold text-gray-900">{authorshipLabel(authorship)}.</span>{' '}
        {authorshipExplanation(authorship)}
      </p>
    </aside>
  )
}
