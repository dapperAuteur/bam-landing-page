import { authorshipExplanation, authorshipLabel, isAuthorship, type Authorship } from './authorship'

// Text and extension fields shared by /feed.json and /feed.xml, so both feeds say the same
// thing about a post and one test covers the wording.

export interface FeedPostFields {
  synopsis?: string | null
  excerpt?: string
  description?: string
  authorship?: string | null
}

/** The author's synopsis, trimmed, or '' when the post has none. */
export function feedSynopsis(post: FeedPostFields): string {
  return (post.synopsis ?? '').trim()
}

/**
 * The item's body text: the synopsis first (the human-written part), then the excerpt (or the
 * description when there is no excerpt), separated by a blank line. Posts with no synopsis
 * read exactly as before.
 */
export function feedItemText(post: FeedPostFields): string {
  const excerpt = (post.excerpt || post.description || '').trim()
  return [feedSynopsis(post), excerpt].filter(Boolean).join('\n\n')
}

export interface FeedAuthorship {
  value: Authorship
  label: string
  explanation: string
}

/** The authorship disclosure as a small object for JSON Feed's `_`-prefixed extension slot. */
export function feedAuthorship(post: FeedPostFields): FeedAuthorship | null {
  const value = post.authorship
  if (!isAuthorship(value)) return null
  return { value, label: authorshipLabel(value), explanation: authorshipExplanation(value) }
}

/**
 * One line for RSS, which has no standard element for this: "Authorship: Human written, AI
 * drafted." Appended to the item description after the excerpt. '' when none is set.
 */
export function feedAuthorshipLine(post: FeedPostFields): string {
  const a = feedAuthorship(post)
  return a ? `Authorship: ${a.label}.` : ''
}
