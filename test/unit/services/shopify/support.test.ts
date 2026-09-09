import { describe, expect, it, vi } from 'vitest'
import { fetchShopifySupportContent } from '~~/services/shopify/support'
import { loadShopifySupportContent } from '~~/server/utils/shopify/support'

describe('support content requests', () => {
  it('fetches the second page of FAQ records with the requested language', async () => {
    const query = vi.fn().mockImplementation(async (_document, variables) => {
      if (variables.type === 'faq_category') return { metaobjects: { nodes: [], pageInfo: { hasNextPage: false } } }
      return { metaobjects: { nodes: [{ handle: variables.after ? 'second' : 'first', fields: [] }], pageInfo: { hasNextPage: !variables.after, endCursor: 'cursor-1' } } }
    })
    const result = await fetchShopifySupportContent({ query }, 'faq', 'JA')
    expect(result.questions?.map(item => item.handle)).toEqual(['first', 'second'])
    expect(query.mock.calls.every(call => call[1].language === 'JA')).toBe(true)
  })

  it('does not query About or FAQ when loading a policy', async () => {
    const query = vi.fn().mockResolvedValue({ shop: { shipping: { title: 'Shipping', body: '<p>Ships worldwide.</p>' } } })
    const result = await loadShopifySupportContent({ query }, { page: 'shipping', locale: 'en' })
    expect(result.policy?.bodyHtml).toBe('<p>Ships worldwide.</p>')
    expect(query).toHaveBeenCalledTimes(1)
    expect(query.mock.calls[0]?.[0]).not.toContain('metaobjects')
  })

  it('rejects unknown pages and locales before querying Shopify', async () => {
    const query = vi.fn()
    await expect(loadShopifySupportContent({ query }, { page: 'products', locale: 'en' })).rejects.toMatchObject({ statusCode: 400 })
    await expect(loadShopifySupportContent({ query }, { page: 'about', locale: 'bad' })).rejects.toMatchObject({ statusCode: 400 })
    expect(query).not.toHaveBeenCalled()
  })

  it('does not serve partial legal content when Shopify fails', async () => {
    const query = vi.fn().mockRejectedValue(new Error('private upstream error'))
    await expect(loadShopifySupportContent({ query }, { page: 'returns' })).rejects.toThrow('private upstream error')
  })
})
