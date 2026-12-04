import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseBlogQuery } from '../../../server/utils/shopify/blog'
import { fetchBlogPage, fetchBlogPost } from '../../../services/shopify/blog'
import { ShopifyConfigurationError } from '../../../services/shopify/storefront.client'
import { mapShopifyArticle } from '../../../services/adapters/shopify-blog.adapter'
import type { BlogCategory } from '../../../types/blog'

const article = { id: 'a1', handle: 'care', title: 'Care', contentHtml: '<p>Care instructions</p>', publishedAt: '2026-01-01T00:00:00Z', tags: [] }
const pageInfo = { hasNextPage: false, hasPreviousPage: false, startCursor: null, endCursor: null }

describe('blog request contract', () => {
  afterEach(() => vi.restoreAllMocks())
  it('rejects conflicting, oversized and unrecognized parameters', () => {
    for (const input of [{ before: 'abc', after: 'def' }, { category: 'bad' }, { after: ['a'] }, { after: 'x'.repeat(1025) }, { preview: 'true' }]) expect(() => parseBlogQuery(input)).toThrow()
    expect(parseBlogQuery({ category: 'care', after: 'abc==' })).toEqual({ category: 'care', after: 'abc==' })
  })
  it('uses backward pagination and filters at Shopify before paginating', async () => {
    const query = vi.fn().mockResolvedValue({ blog: { articles: { nodes: [], pageInfo: { hasNextPage: false, hasPreviousPage: false, startCursor: null, endCursor: null } } } })
    await fetchBlogPage({ query }, 'journal', { before: 'cursor', category: 'care' })
    expect(query.mock.calls[0]?.[1]).toMatchObject({ first: null, last: 9, before: 'cursor', query: 'tag:"category:care" AND tag_not:"category:buying-guides"' })
    expect(query.mock.calls[0]?.[2]).toEqual({ timeoutMs: 10_000 })
  })
  it('uses fixed category filters matching adapter precedence for every controlled-tag combination', async () => {
    const expectedQueries: Record<BlogCategory, string> = {
      'buying-guides': 'tag:"category:buying-guides"',
      'care': 'tag:"category:care" AND tag_not:"category:buying-guides"',
      'stories': 'tag_not:"category:buying-guides" AND tag_not:"category:care"',
    }
    const categories = ['buying-guides', 'care', 'stories'] as const
    const query = vi.fn().mockResolvedValue({ blog: { articles: { nodes: [], pageInfo } } })
    const filters = new Map<BlogCategory, string>()
    for (const category of categories) {
      await fetchBlogPage({ query }, 'journal', { category })
      const filter = query.mock.lastCall?.[1].query as string
      expect(filter).toBe(expectedQueries[category])
      filters.set(category, filter)
    }
    // Evaluate the documented tag/tag_not AND subset against all eight sets,
    // including no controlled tags, and reverse tag order to check precedence.
    for (let mask = 0; mask < 8; mask++) {
      const tags = ['editorial', ...categories.filter((_, index) => mask & (1 << index)).map(category => `category:${category}`)].reverse()
      const assigned = mapShopifyArticle({ ...article, tags })!.category
      const matches = categories.filter(category => filters.get(category)!.split(' AND ').every(clause => {
        const match = /^(tag|tag_not):"([^"]+)"$/.exec(clause)
        if (!match) throw new Error(`Unsupported search clause: ${clause}`)
        return match[1] === 'tag' ? tags.includes(match[2]!) : !tags.includes(match[2]!)
      }))
      expect(matches, `tags: ${tags.join(', ')}`).toEqual([assigned])
    }
    await fetchBlogPage({ query }, 'journal', {})
    expect(query.mock.lastCall?.[1].query).toBeNull()
    expect(query.mock.lastCall?.[0]).toMatch(/sortKey: PUBLISHED_AT, reverse: true/)
  })
  it('does not disguise upstream failures or broken pagination as empty results', async () => {
    await expect(fetchBlogPage({ query: vi.fn().mockRejectedValue(new Error('outage')) }, 'journal', {})).rejects.toThrow('outage')
    await expect(fetchBlogPage({ query: vi.fn().mockResolvedValue({ blog: { articles: { nodes: [], pageInfo: { hasNextPage: true } } } }) }, 'journal', {})).rejects.toThrow('cursor')
  })
  it('returns null for a missing article and preserves upstream errors', async () => {
    expect(await fetchBlogPost({ query: vi.fn().mockResolvedValue({ blog: { articleByHandle: null } }) }, 'journal', 'missing')).toBeNull()
    await expect(fetchBlogPost({ query: vi.fn().mockRejectedValue(new Error('outage')) }, 'journal', 'missing')).rejects.toThrow('outage')
  })
  it('classifies missing blogs as configuration errors in list and detail', async () => {
    const client = { query: vi.fn().mockResolvedValue({ blog: null }) }
    await expect(fetchBlogPost(client, 'journal', 'care')).rejects.toBeInstanceOf(ShopifyConfigurationError)
    await expect(fetchBlogPage(client, 'journal', {})).rejects.toBeInstanceOf(ShopifyConfigurationError)
  })
  it('rejects malformed article payloads instead of returning a missing article', async () => {
    for (const payload of [null, {}, { blog: {} }, { blog: { articleByHandle: false } }, { blog: { articleByHandle: { ...article, contentHtml: null } } }, { blog: { articleByHandle: { ...article, publishedAt: 'invalid' } } }]) {
      await expect(fetchBlogPost({ query: vi.fn().mockResolvedValue(payload) }, 'journal', 'care')).rejects.toThrow('Invalid blog')
    }
  })
  it('keeps article content when the independent related-products query fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const query = vi.fn().mockResolvedValueOnce({ blog: { articleByHandle: article } }).mockRejectedValueOnce(new Error('Metafield access denied'))
    const post = await fetchBlogPost({ query }, 'journal', 'care')
    expect(post?.body[0]?.children?.[0]?.text).toBe('Care instructions')
    expect(post?.products).toEqual([])
    expect(query.mock.calls[0]?.[0]).not.toContain('metafield')
    expect(query.mock.calls[1]?.[0]).toContain('metafield')
    expect(query.mock.calls[0]?.[2]).toEqual({ timeoutMs: 10_000 })
    expect(query.mock.calls[1]?.[2]).toEqual({ timeoutMs: 5000 })
    expect(warn).toHaveBeenCalledExactlyOnceWith('[blog] Related products unavailable; serving article without recommendations')
  })
  it('fetches both current variant price bounds in the US Storefront context', async () => {
    const relatedProducts = { references: { nodes: [{
      id: 'p1', handle: 'glove', title: 'Glove', priceRange: {
        minVariantPrice: { amount: '29.99', currencyCode: 'USD' },
        maxVariantPrice: { amount: '39.99', currencyCode: 'USD' },
      },
    }] } }
    const query = vi.fn()
      .mockResolvedValueOnce({ blog: { articleByHandle: article } })
      .mockResolvedValueOnce({ blog: { articleByHandle: { relatedProducts } } })
    const post = await fetchBlogPost({ query }, 'journal', 'care')
    const relatedQuery = query.mock.calls[1]?.[0]
    expect(relatedQuery).toContain('@inContext(country: US, language: EN)')
    expect(relatedQuery).toMatch(/priceRange\s*\{\s*minVariantPrice\s*\{\s*amount\s+currencyCode\s*\}\s*maxVariantPrice\s*\{\s*amount\s+currencyCode\s*\}\s*\}/)
    expect(post?.products[0]?.price).toEqual({ amount: 29.99, currencyCode: 'USD', hasRange: true })
  })
  it('checks every pagination field and rejects malformed list nodes', async () => {
    for (const page of [{ ...pageInfo, hasPreviousPage: undefined }, { ...pageInfo, startCursor: undefined }, { ...pageInfo, endCursor: 4 }, { ...pageInfo, endCursor: 'bad\u007f' }, { ...pageInfo, hasPreviousPage: true }, { ...pageInfo, hasNextPage: true }]) {
      const query = vi.fn().mockResolvedValue({ blog: { articles: { nodes: [], pageInfo: page } } })
      await expect(fetchBlogPage({ query }, 'journal', {})).rejects.toThrow('cursor')
    }
    for (const nodes of [[article], [null]]) {
      const query = vi.fn().mockResolvedValue({ blog: { articles: { nodes, pageInfo } } })
      await expect(fetchBlogPage({ query }, 'journal', {})).rejects.toThrow()
    }
    expect(() => parseBlogQuery({ after: 'bad\u007f' })).toThrow()
  })
})
