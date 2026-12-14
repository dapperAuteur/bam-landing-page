import { describe, expect, it } from 'vitest'
import {
  CAROUSEL,
  CAROUSEL_IMAGE_HINT,
  FEATURED_CARD,
  FEATURED_IMAGE_RECOMMENDATION,
  HERO,
  INLINE_IMAGE_HINT,
  OG_CARD,
  assessFeaturedImage,
} from '../blog/media-dimensions'

/**
 * The numbers come from the rendering classes (see the module header). These tests pin them so
 * a change to the hero or OG route that forgets this file fails here instead of misleading
 * the author in the editor.
 */
describe('media dimension constants', () => {
  it('match the hero (max-w-4xl by max-h-[28rem]), the featured card (h-56) and the OG route', () => {
    expect(HERO).toEqual({ maxWidth: 896, maxHeight: 448, ratio: 2 })
    expect(FEATURED_CARD.height).toBe(224)
    expect(OG_CARD).toEqual({ width: 1200, height: 630 })
    expect(CAROUSEL.servedWidth).toBe(768)
    expect(CAROUSEL.ratio).toBeCloseTo(1.6)
  })

  it('recommends 16:9 and names both the hero crop and the social card size', () => {
    expect(FEATURED_IMAGE_RECOMMENDATION.width / FEATURED_IMAGE_RECOMMENDATION.height).toBeCloseTo(16 / 9)
    expect(FEATURED_IMAGE_RECOMMENDATION.hint).toContain('1600 by 900')
    expect(FEATURED_IMAGE_RECOMMENDATION.hint).toContain('1200 by 630')
    expect(FEATURED_IMAGE_RECOMMENDATION.hint).toContain('896 by 448')
    expect(INLINE_IMAGE_HINT).toContain('1600')
    expect(CAROUSEL_IMAGE_HINT).toContain('16:10')
    for (const text of [FEATURED_IMAGE_RECOMMENDATION.hint, INLINE_IMAGE_HINT, CAROUSEL_IMAGE_HINT]) {
      expect(text).not.toMatch(/[–—]/)
    }
  })
})

describe('assessFeaturedImage', () => {
  it('says nothing when a dimension is unknown', () => {
    expect(assessFeaturedImage(null)).toBeNull()
    expect(assessFeaturedImage(undefined)).toBeNull()
    expect(assessFeaturedImage({})).toBeNull()
    expect(assessFeaturedImage({ width: 1600 })).toBeNull()
    expect(assessFeaturedImage({ width: 0, height: 900 })).toBeNull()
  })

  it('accepts the recommended sizes and the social card size', () => {
    expect(assessFeaturedImage({ width: 1600, height: 900 })).toBeNull()
    expect(assessFeaturedImage({ width: 1200, height: 630 })).toBeNull()
    expect(assessFeaturedImage({ width: 4192, height: 2795 })).toBeNull() // a 3:2 camera file
    expect(assessFeaturedImage({ width: 2000, height: 1000 })).toBeNull() // exactly the hero ratio
  })

  it('notes an image smaller than the hero', () => {
    const note = assessFeaturedImage({ width: 800, height: 450 })
    expect(note).toContain('800 by 450 px')
    expect(note).toContain('smaller than the hero')
  })

  it('notes a portrait or square image, which the 2:1 hero would gut', () => {
    expect(assessFeaturedImage({ width: 1200, height: 1600 })).toContain('most of its height will be cut')
    expect(assessFeaturedImage({ width: 1200, height: 1200 })).toContain('1:1')
  })

  it('notes a very wide image, which loses its sides', () => {
    const note = assessFeaturedImage({ width: 3000, height: 1000 })
    expect(note).toContain('3:1')
    expect(note).toContain('sides will be cropped')
  })

  it('never uses a dash in a note', () => {
    for (const dims of [
      { width: 800, height: 450 },
      { width: 1200, height: 1600 },
      { width: 3000, height: 1000 },
    ]) {
      expect(assessFeaturedImage(dims)).not.toMatch(/[–—]/)
    }
  })
})
