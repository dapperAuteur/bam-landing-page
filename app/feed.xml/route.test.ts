import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * /feed.xml puts the synopsis first in <description>, then the excerpt, then one plain line
 * naming the authorship. RSS 2.0 has no element for either, and the feed invents no namespace.
 * A post with neither field reads exactly as before.
 */
const DATA_MODULE = '@/lib/blogData'

const posts = [
  {
    slug: 'with-both',
    title: 'With <both>',
    description: 'Desc.',
    excerpt: 'The excerpt & more.',
    synopsis: 'My own words.',
    authorship: 'ai-written',
    category: 'Athletics',
    tags: [],
    readTime: '2 min read',
    publishDate: '2026-12-02',
  },
  {
    slug: 'plain',
    title: 'Plain',
    description: 'Desc.',
    excerpt: 'Only an excerpt.',
    category: 'Athletics',
    tags: [],
    readTime: '2 min read',
    publishDate: '2026-12-01',
  },
]

vi.mock('@/lib/blogData', () => ({ getAllBlogPosts: vi.fn() }))

function descriptionOf(xml: string, slug: string): string {
  const item = xml.split('<item>').find(chunk => chunk.includes(`/blog/${slug}</link>`))
  expect(item, `item for ${slug}`).toBeDefined()
  const m = /<description>([\s\S]*?)<\/description>/.exec(item as string)
  return m ? m[1] : ''
}

describe('GET /feed.xml', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('writes synopsis, excerpt, then the authorship line, escaped', async () => {
    const data = await import(DATA_MODULE)
    vi.mocked(data.getAllBlogPosts).mockResolvedValue(posts as never)
    const { GET } = await import('./route')
    const res = await GET()
    expect(res.headers.get('Content-Type')).toContain('application/rss+xml')
    const xml = await res.text()

    expect(descriptionOf(xml, 'with-both')).toBe(
      'My own words.\n\nThe excerpt &amp; more.\n\nAuthorship: AI written.',
    )
    expect(descriptionOf(xml, 'plain')).toBe('Only an excerpt.')
    // No invented namespace or element for the two fields.
    expect(xml).not.toContain('xmlns:bam')
    expect(xml).not.toContain('<synopsis>')
    expect(xml).not.toContain('<authorship>')
  })
})
