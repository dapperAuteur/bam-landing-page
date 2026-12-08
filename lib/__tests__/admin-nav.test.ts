import { describe, expect, it } from 'vitest'
import { ADMIN_GROUPS, activeAdminHref } from '../admin-nav'

describe('activeAdminHref', () => {
  it('lights Posts, not Legacy posts, on the CMS blog pages', () => {
    expect(activeAdminHref('/admin/blog/posts')).toBe('/admin/blog/posts')
    expect(activeAdminHref('/admin/blog/posts/abc123')).toBe('/admin/blog/posts')
    expect(activeAdminHref('/admin/blog/posts/new')).toBe('/admin/blog/posts')
  })

  it('lights Legacy posts on the legacy page only', () => {
    expect(activeAdminHref('/admin/blog')).toBe('/admin/blog')
  })

  it('matches nested pages and ignores look-alike prefixes', () => {
    expect(activeAdminHref('/admin/galleries/xyz')).toBe('/admin/galleries')
    expect(activeAdminHref('/admin/photosets')).toBeNull()
    expect(activeAdminHref('/')).toBeNull()
    expect(activeAdminHref(null)).toBeNull()
  })
})

describe('ADMIN_GROUPS', () => {
  it('lists every admin page once', () => {
    const hrefs = ADMIN_GROUPS.flatMap((g) => g.links.map((l) => l.href))
    expect(new Set(hrefs).size).toBe(hrefs.length)
    expect(hrefs.sort()).toEqual(
      [
        '/admin/approvals', '/admin/blog', '/admin/blog/posts', '/admin/contact', '/admin/content',
        '/admin/galleries', '/admin/guide', '/admin/logs', '/admin/photos', '/admin/projects',
      ].sort(),
    )
  })
})
