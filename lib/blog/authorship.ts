// Authorship disclosure and the author's synopsis: the two human-written parts of a post.
//
// `authorship` says how much of the post an AI produced. It is stored on the blog_posts row
// as one of three fixed strings (or null for posts that predate the field). Publishing
// requires a choice; a draft may leave it empty. `synopsis` is the paragraph BAM writes
// himself for every post; it is shown above the body and in the feeds, and is never
// generated.
//
// Import-safe everywhere (no React, no mongodb), so the editor, the API routes, the public
// page, the feeds, and the tests all read the same three values and the same wording.

export const AUTHORSHIP_VALUES = [
  'ai-written',
  'human-written-ai-drafted',
  'human-written-ai-researched',
] as const

export type Authorship = (typeof AUTHORSHIP_VALUES)[number]

export interface AuthorshipOption {
  value: Authorship
  /** Short label, shown in the editor's radio group and on the public post. */
  label: string
  /** One plain sentence a reader can act on. No marketing tone. */
  explanation: string
}

export const AUTHORSHIP_OPTIONS: readonly AuthorshipOption[] = [
  {
    value: 'ai-written',
    label: 'AI written',
    explanation: 'An AI wrote this post; the author chose the topic, checked it, and published it.',
  },
  {
    value: 'human-written-ai-drafted',
    label: 'Human written, AI drafted',
    explanation: 'An AI drafted this post; the author rewrote and edited it.',
  },
  {
    value: 'human-written-ai-researched',
    label: 'Human written, AI researched',
    explanation: 'The author wrote this post; an AI helped find and check the sources.',
  },
]

/** Longest synopsis the API accepts. The editor shows a counter against the same number. */
export const SYNOPSIS_MAX_LENGTH = 600

export function isAuthorship(value: unknown): value is Authorship {
  return typeof value === 'string' && (AUTHORSHIP_VALUES as readonly string[]).includes(value)
}

export function authorshipOption(value: Authorship): AuthorshipOption {
  // AUTHORSHIP_OPTIONS covers every member of AUTHORSHIP_VALUES, so this never misses.
  return AUTHORSHIP_OPTIONS.find(o => o.value === value) as AuthorshipOption
}

export function authorshipLabel(value: Authorship): string {
  return authorshipOption(value).label
}

export function authorshipExplanation(value: Authorship): string {
  return authorshipOption(value).explanation
}

/**
 * schema.org `digitalSourceType` (a CreativeWork property, values from the IPTC digital
 * source type vocabulary) for the one case that maps cleanly. Read 2026-12-13:
 *   - https://schema.org/digitalSourceType: "Indicates an IPTCDigitalSourceEnumeration code
 *     indicating the nature of the digital source(s) for some CreativeWork."
 *   - https://cv.iptc.org/newscodes/digitalsourcetype/ trainedAlgorithmicMedia: "Created
 *     using Generative AI"; compositeWithTrainedAlgorithmicMedia: "Edited using Generative AI
 *     ... such as with inpainting or outpainting", which is AI editing human work, the inverse
 *     of "AI drafted, human rewrote", so it is not used.
 * The two human-written values are human-authored text and get no digitalSourceType; the
 * JSON-LD `author` Person already says who wrote them.
 */
export function authorshipDigitalSourceType(value: Authorship | null | undefined): string | null {
  return value === 'ai-written' ? 'https://schema.org/TrainedAlgorithmicMediaDigitalSource' : null
}

export type PostInputValidation =
  | { ok: true; synopsis: string; authorship: Authorship | null }
  | { ok: false; error: string }

/**
 * Validate the two fields as they arrive from the editor (or any other client).
 *
 * - `synopsis`: optional; trimmed; empty becomes ''. Longer than SYNOPSIS_MAX_LENGTH is an
 *   error, not a silent cut, so nothing BAM wrote disappears.
 * - `authorship`: optional for a draft, required to publish; must be one of the three values.
 *   `undefined` means "not sent" and is treated like null here; the PUT route merges with
 *   the stored value before calling this, so a partial update of another field cannot fail.
 */
export function validatePostInput(input: {
  status: 'draft' | 'published'
  synopsis?: unknown
  authorship?: unknown
}): PostInputValidation {
  const rawSynopsis = input.synopsis
  if (rawSynopsis != null && typeof rawSynopsis !== 'string') {
    return { ok: false, error: 'synopsis must be text' }
  }
  const synopsis = (rawSynopsis ?? '').trim()
  if (synopsis.length > SYNOPSIS_MAX_LENGTH) {
    return {
      ok: false,
      error: `synopsis is ${synopsis.length} characters; the limit is ${SYNOPSIS_MAX_LENGTH}`,
    }
  }

  const rawAuthorship = input.authorship
  let authorship: Authorship | null = null
  if (rawAuthorship != null && rawAuthorship !== '') {
    if (!isAuthorship(rawAuthorship)) {
      return {
        ok: false,
        error: `authorship must be one of: ${AUTHORSHIP_VALUES.join(', ')}`,
      }
    }
    authorship = rawAuthorship
  }

  if (input.status === 'published' && !authorship) {
    return { ok: false, error: 'Choose an authorship disclosure before publishing' }
  }

  return { ok: true, synopsis, authorship }
}
