import { describe, expect, it } from 'vitest'
import {
  AUTHORSHIP_OPTIONS,
  AUTHORSHIP_VALUES,
  SYNOPSIS_MAX_LENGTH,
  authorshipDigitalSourceType,
  authorshipExplanation,
  authorshipLabel,
  isAuthorship,
  validatePostInput,
} from '../blog/authorship'

/**
 * The authorship disclosure is a contract between the editor, the API, the public page and
 * the feeds: three fixed values, three labels, three explanations. These tests pin the values
 * and the publish rule (a draft may be undisclosed; a published post may not).
 */
describe('authorship values', () => {
  it('has exactly the three agreed values with their labels', () => {
    expect(AUTHORSHIP_VALUES).toEqual([
      'ai-written',
      'human-written-ai-drafted',
      'human-written-ai-researched',
    ])
    expect(authorshipLabel('ai-written')).toBe('AI written')
    expect(authorshipLabel('human-written-ai-drafted')).toBe('Human written, AI drafted')
    expect(authorshipLabel('human-written-ai-researched')).toBe('Human written, AI researched')
  })

  it('gives every value one plain-words explanation that ends as a sentence', () => {
    expect(AUTHORSHIP_OPTIONS.map(o => o.value)).toEqual([...AUTHORSHIP_VALUES])
    for (const value of AUTHORSHIP_VALUES) {
      const text = authorshipExplanation(value)
      expect(text.length).toBeGreaterThan(20)
      expect(text.endsWith('.')).toBe(true)
      // No dashes of any kind in reader-facing copy (house rule).
      expect(text).not.toMatch(/[–—]/)
    }
    expect(authorshipExplanation('human-written-ai-drafted')).toBe(
      'An AI drafted this post; the author rewrote and edited it.',
    )
  })

  it('recognizes only the three values', () => {
    for (const v of AUTHORSHIP_VALUES) expect(isAuthorship(v)).toBe(true)
    expect(isAuthorship('human-written')).toBe(false)
    expect(isAuthorship('')).toBe(false)
    expect(isAuthorship(null)).toBe(false)
    expect(isAuthorship(undefined)).toBe(false)
    expect(isAuthorship(2)).toBe(false)
  })

  it('maps only "AI written" to a schema.org digitalSourceType', () => {
    expect(authorshipDigitalSourceType('ai-written')).toBe(
      'https://schema.org/TrainedAlgorithmicMediaDigitalSource',
    )
    expect(authorshipDigitalSourceType('human-written-ai-drafted')).toBeNull()
    expect(authorshipDigitalSourceType('human-written-ai-researched')).toBeNull()
    expect(authorshipDigitalSourceType(null)).toBeNull()
    expect(authorshipDigitalSourceType(undefined)).toBeNull()
  })
})

describe('validatePostInput', () => {
  it('lets a draft save with nothing chosen and nothing written', () => {
    expect(validatePostInput({ status: 'draft' })).toEqual({ ok: true, synopsis: '', authorship: null })
    expect(validatePostInput({ status: 'draft', synopsis: null, authorship: null })).toEqual({
      ok: true,
      synopsis: '',
      authorship: null,
    })
    expect(validatePostInput({ status: 'draft', synopsis: '', authorship: '' })).toEqual({
      ok: true,
      synopsis: '',
      authorship: null,
    })
  })

  it('refuses to publish without an authorship choice', () => {
    const r = validatePostInput({ status: 'published', synopsis: 'Fine.' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/authorship/i)
    const empty = validatePostInput({ status: 'published', authorship: '' })
    expect(empty.ok).toBe(false)
  })

  it('publishes with any of the three values, trimming the synopsis', () => {
    for (const value of AUTHORSHIP_VALUES) {
      expect(validatePostInput({ status: 'published', synopsis: '  Why I wrote it.  ', authorship: value })).toEqual({
        ok: true,
        synopsis: 'Why I wrote it.',
        authorship: value,
      })
    }
  })

  it('rejects an unknown authorship value even on a draft', () => {
    const r = validatePostInput({ status: 'draft', authorship: 'human-written' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain('ai-written')
  })

  it('rejects a synopsis over the limit instead of cutting it', () => {
    const atLimit = 'x'.repeat(SYNOPSIS_MAX_LENGTH)
    expect(validatePostInput({ status: 'draft', synopsis: atLimit }).ok).toBe(true)
    const over = validatePostInput({ status: 'draft', synopsis: atLimit + 'y' })
    expect(over.ok).toBe(false)
    if (!over.ok) expect(over.error).toContain(String(SYNOPSIS_MAX_LENGTH))
    // Surrounding whitespace does not count against the limit.
    expect(validatePostInput({ status: 'draft', synopsis: `  ${atLimit}  ` }).ok).toBe(true)
  })

  it('rejects a non-text synopsis', () => {
    expect(validatePostInput({ status: 'draft', synopsis: 42 }).ok).toBe(false)
    expect(validatePostInput({ status: 'draft', synopsis: { text: 'no' } }).ok).toBe(false)
  })
})
