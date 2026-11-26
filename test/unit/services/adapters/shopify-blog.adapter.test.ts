import { describe, expect, it } from 'vitest'
import {
  mapShopifyBlogPost,
  mapShopifyBlogPostSummary,
  sanitizeShopifyArticleHtml,
} from '../../../../services/adapters/shopify-blog.adapter'

describe('shopify blog adapter', () => {
  it('maps summary fields and rejects invalid handles', () => {
    expect(mapShopifyBlogPostSummary({
      id: 'gid://shopify/Article/1',
      handle: 'winter-hiking-gloves',
      title: 'How to Choose Winter Gloves',
      excerpt: 'Warmth and grip essentials.',
      publishedAt: '2026-10-15T00:00:00Z',
      tags: ['Gear Guide', 'Winter'],
      image: { url: 'https://cdn.shopify.com/article.jpg', altText: 'Gloves in snow' },
      authorV2: { name: 'OZERO Lab' },
      blog: { handle: 'journal', title: 'OZERO Journal' },
    })).toEqual({
      id: 'gid://shopify/Article/1',
      slug: 'winter-hiking-gloves',
      title: 'How to Choose Winter Gloves',
      tag: 'Gear Guide',
      tags: ['Gear Guide', 'Winter'],
      excerpt: 'Warmth and grip essentials.',
      publishedAt: 'Oct 15, 2026',
      publishedIso: '2026-10-15T00:00:00.000Z',
      coverImage: 'https://cdn.shopify.com/article.jpg',
      coverAlt: 'Gloves in snow',
      author: 'OZERO Lab',
      blogHandle: 'journal',
      blogTitle: 'OZERO Journal',
    })

    expect(mapShopifyBlogPostSummary({ id: 'gid://shopify/Article/2', handle: '../escape', title: 'Bad' })).toBeNull()
  })

  it('sanitizes article HTML and hardens external links', () => {
    const html = sanitizeShopifyArticleHtml(
      '<h2>Warmth</h2><p>Read <a href="https://example.com">more</a> and <a href="javascript:alert(1)">bad</a></p><script>alert(1)</script>',
    )
    expect(html).toContain('<h2>Warmth</h2>')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('javascript:')

    const post = mapShopifyBlogPost({
      id: 'gid://shopify/Article/3',
      handle: 'care-guide',
      title: 'Glove Care Guide',
      contentHtml: '<p>Hand wash cold.</p><iframe src="https://evil.test"></iframe>',
      seo: { title: 'SEO Title', description: 'SEO Desc' },
    })
    expect(post?.content).toBe('<p>Hand wash cold.</p>')
    expect(post?.seoTitle).toBe('SEO Title')
    expect(post?.seoDescription).toBe('SEO Desc')
  })
})
