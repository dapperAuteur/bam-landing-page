import { describe, expect, it } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import AuthorSynopsis, { AuthorshipNote } from '@/components/blog/AuthorSynopsis'
import { renderMdx } from '@/lib/mdx/render'

// Two reader-facing rules from 2026-12-13:
//   1. The synopsis block holds the synopsis only; the authorship disclosure closes the post.
//   2. A fenced code block with no language renders as plain text in the dark code block,
//      not as inline code (light background, pink text) laid over a dark <pre>, which is
//      what made the Cloudinary lines in "I Was in Every 360 Photo I Took" unreadable.

describe('authorship placement', () => {
  it('the synopsis block carries the synopsis and no disclosure', () => {
    const html = renderToStaticMarkup(
      React.createElement(AuthorSynopsis, { post: { synopsis: 'My own words about this post.' } }),
    )
    expect(html).toContain('My own words about this post.')
    expect(html).toContain('Author&#x27;s synopsis')
    expect(html).not.toContain('Authorship')
  })

  it('the closing note states the label and the explanation', () => {
    const html = renderToStaticMarkup(
      React.createElement(AuthorshipNote, { authorship: 'human-written-ai-drafted' }),
    )
    expect(html).toContain('Human written, AI drafted.')
    expect(html).toContain('An AI drafted this post; the author rewrote and edited it.')
  })

  it('the closing note renders nothing for a post from before the field existed', () => {
    expect(renderToStaticMarkup(React.createElement(AuthorshipNote, { authorship: null }))).toBe('')
  })
})

describe('fenced code without a language', () => {
  it('renders as plain text in the code block and keeps inline code styled', async () => {
    const source = [
      'Before.',
      '',
      '```',
      'e_pixelate_faces:30',
      'e_blur_region:2000,y_0.8500',
      '```',
      '',
      'After `inline`.',
    ].join('\n')
    const html = renderToStaticMarkup(await renderMdx(source))

    const preStart = html.indexOf('<pre')
    const preEnd = html.indexOf('</pre>')
    expect(preStart).toBeGreaterThan(-1)
    const pre = html.slice(preStart, preEnd)
    expect(pre).toContain('e_pixelate_faces:30')
    expect(pre).toContain('e_blur_region:2000,y_0.8500')
    expect(pre).not.toContain('bg-gray-100')
    expect(pre).not.toContain('text-pink-700')

    // Inline code outside the fence keeps the inline styling.
    expect(html).toMatch(/<code class="[^"]*bg-gray-100[^"]*">inline<\/code>/)
  })

  it('still highlights a fence that names a language', async () => {
    const html = renderToStaticMarkup(await renderMdx('```js\nconst a = 1\n```\n'))
    expect(html).toContain('<pre')
    expect(html).toContain('const')
    expect(html).not.toContain('bg-gray-100')
  })
})
