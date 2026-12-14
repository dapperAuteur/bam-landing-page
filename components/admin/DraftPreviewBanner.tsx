import Link from 'next/link'
import { Eye } from 'lucide-react'

// The bar that marks a draft preview. Fixed to the bottom edge, so it never covers the
// site's fixed top navigation and stays in view however long the post is. The page under it
// is the real post component; this bar is the only thing the public will not see.

export default function DraftPreviewBanner({
  editHref,
  status,
}: {
  editHref: string
  status: 'draft' | 'published'
}) {
  const isDraft = status === 'draft'
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-amber-300 bg-amber-100/95 text-amber-950 shadow-lg backdrop-blur"
    >
      <div className="container-max flex flex-wrap items-center justify-between gap-3 px-4 py-2 text-sm">
        <p className="flex items-center gap-2 font-medium">
          <Eye className="h-4 w-4" aria-hidden="true" />
          {isDraft ? 'Draft preview, not public' : 'Admin preview of a published post'}
          <span className="hidden text-amber-800 sm:inline">
            {isDraft
              ? ': this URL answers only to signed-in admins and is never indexed.'
              : ': the same page as the live URL, rendered fresh.'}
          </span>
        </p>
        <div className="flex items-center gap-4">
          <Link href={editHref} className="rounded-md bg-amber-900 px-3 py-1 font-medium text-white hover:bg-amber-800">
            Edit post
          </Link>
          <Link href="/admin/blog/posts" className="underline underline-offset-2 hover:text-amber-800">
            All posts
          </Link>
        </div>
      </div>
    </div>
  )
}
