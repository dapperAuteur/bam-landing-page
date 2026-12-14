import { describe, expect, it } from 'vitest'
import { BLOG_PREVIEW_PREFIX, isBlogPreviewPath } from '../admin-nav'

/**
 * Two layouts ask this question: PublicLayout (show the site chrome) and AdminShell (hide the
 * admin bar). Both must agree, and neither may mistake a look-alike admin page for the preview.
 */
describe('isBlogPreviewPath', () => {
  it('matches a post slug under the preview prefix, nested slugs included', () => {
    expect(BLOG_PREVIEW_PREFIX).toBe('/admin/blog/preview/')
    expect(isBlogPreviewPath('/admin/blog/preview/my-post')).toBe(true)
    expect(isBlogPreviewPath('/admin/blog/preview/workouts/mai/longevity-protocol-v0')).toBe(true)
  })

  it('does not match the prefix alone or other admin blog pages', () => {
    expect(isBlogPreviewPath('/admin/blog/preview/')).toBe(false)
    expect(isBlogPreviewPath('/admin/blog/preview')).toBe(false)
    expect(isBlogPreviewPath('/admin/blog/posts')).toBe(false)
    expect(isBlogPreviewPath('/admin/blog/posts/new')).toBe(false)
    expect(isBlogPreviewPath('/admin/blog')).toBe(false)
    expect(isBlogPreviewPath('/blog/preview/x')).toBe(false)
    expect(isBlogPreviewPath(null)).toBe(false)
    expect(isBlogPreviewPath(undefined)).toBe(false)
  })
})
