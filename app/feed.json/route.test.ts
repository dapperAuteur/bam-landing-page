import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * /feed.json carries the author's synopsis before the excerpt and the authorship disclosure
 * in the `_bam` extension object. A post with neither reads exactly as it did before the two
 * fields existed. The data layer is mocked; the route's shaping is what is under test.
 */
const DATA_MODULE = '@/lib/blogData'

const BASE = {
  description: 'Desc.',
  category: 'Software Development',
  tags: ['a'],
  readTime: '3 min read',
  featured: false,
}

const posts = [
  {
    ...BASE,
    slug: 'with-both',
    title: 'With both',
    excerpt: 'The excerpt.',
    synopsis: '  My own words about it.  ',
    authorship: 'human-written-ai-drafted',
    publishDate: '2026-12-02',
  },
  {
    ...BASE,
    slug: 'plain',
    title: 'Plain',
    excerpt: 'Only an excerpt.',
    publishDate: '2026-12-01',
  },
  {
    ...BASE,
    slug: 'legacy-null',
    title: 'Legacy row',
    excerpt: '',
    synopsis: null,
    authorship: null,
    publishDate: '2026-11-30',
  },
]

vi.mock('@/lib/blogData', () => ({ getAllBlogPosts: vi.fn() }))

async function loadFeed() {
  const data = await import(DATA_MODULE)
  vi.mocked(data.getAllBlogPosts).mockResolvedValue(posts as never)
  const { GET } = await import('./route')
  const res = await GET()
  return JSON.parse(await res.text())
}

describe('GET /feed.json', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('puts the synopsis before the excerpt and the disclosure in _bam', async () => {
    const feed = await loadFeed()
    const item = feed.items.find((i: { id: string }) => i.id.endsWith('/with-both'))
    expect(item.summary).toBe('My own words about it.\n\nThe excerpt.')
    expect(item.content_text).toBe(item.summary)
    expect(item._bam).toEqual({
      synopsis: 'My own words about it.',
      authorship: {
        value: 'human-written-ai-drafted',
        label: 'Human written, AI drafted',
        explanation: 'An AI drafted this post; the author rewrote and edited it.',
      },
    })
  })

  it('leaves a post without the fields exactly as before', async () => {
    const feed = await loadFeed()
    const plain = feed.items.find((i: { id: string }) => i.id.endsWith('/plain'))
    expect(plain.summary).toBe('Only an excerpt.')
    expect(plain.content_text).toBe('Only an excerpt.')
    expect(plain).not.toHaveProperty('_bam')

    const legacy = feed.items.find((i: { id: string }) => i.id.endsWith('/legacy-null'))
    expect(legacy.summary).toBe('Desc.') // excerpt empty, description fallback as before
    expect(legacy).not.toHaveProperty('_bam')
  })

  it('keeps the feed valid JSON Feed 1.1 with the right content type', async () => {
    const data = await import(DATA_MODULE)
    vi.mocked(data.getAllBlogPosts).mockResolvedValue(posts as never)
    const { GET } = await import('./route')
    const res = await GET()
    expect(res.headers.get('Content-Type')).toContain('application/feed+json')
    const feed = JSON.parse(await res.text())
    expect(feed.version).toBe('https://jsonfeed.org/version/1.1')
    expect(feed.items).toHaveLength(3)
    // Every custom key on an item starts with an underscore, as the spec requires.
    for (const item of feed.items) {
      const standard = new Set(['id', 'url', 'title', 'summary', 'content_text', 'date_published', 'tags'])
      for (const key of Object.keys(item)) {
        if (!standard.has(key)) expect(key.startsWith('_')).toBe(true)
      }
    }
  })
})
