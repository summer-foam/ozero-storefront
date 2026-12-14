import { describe, expect, it, vi } from 'vitest'
import { mapShopifyProductDetail } from '~~/services/adapters/shopify-product.adapter'
import { fetchShopifyCatalog } from '~~/services/shopify/catalog'
import { fetchShopifyHomeBannerMetaobjects } from '~~/services/shopify/content'
import { parseShopifyContentContext } from '~~/server/utils/shopify/content-context'
import { mapShopifySpecData, toShopifyCollectionFilters } from '~~/services/adapters/shopify-spec.adapter'
import { localizeShopifyContentLinks, mapShopifyMenuLinks } from '~~/services/adapters/shopify-menu.adapter'

const source = { id: 'gid://shopify/Product/1', options: [{ name: 'Color', values: ['Black'] }, { name: 'Size', values: ['M'] }], variants: { nodes: [{ id: 'gid://shopify/ProductVariant/1', availableForSale: true, selectedOptions: [{ name: 'Color', value: 'Black' }, { name: 'Size', value: 'M' }] }] } }
const translated = { ...source, descriptionHtml: '<h2>제품 특징</h2><p>따뜻함 <strong>보온</strong></p><script>alert(1)</script>', options: [{ name: '색상', values: ['검정'] }, { name: '크기', values: ['중간'] }], variants: { nodes: [{ ...source.variants.nodes[0], selectedOptions: [{ name: '색상', value: '검정' }, { name: '크기', value: '중간' }] }] } }

describe('localized catalog and content', () => {
  it('strictly resolves content context, allows decoupled USD country/language, and rejects conflicting or malformed inputs', () => {
    expect(parseShopifyContentContext({})).toEqual({ country: 'US', language: 'EN', locale: 'en' })
    expect(parseShopifyContentContext({ language: 'ko-KR' })).toEqual({ country: 'KR', language: 'KO', locale: 'ko' })
    expect(parseShopifyContentContext({ country: 'US', language: 'JA' })).toEqual({ country: 'US', language: 'JA', locale: 'ja' })
    for (const input of [{ country: 'US', language: 'JA', locale: 'en' }, { country: 'CN' }, { language: '' }, { country: ['KR', 'US'] }]) {
      expect(() => parseShopifyContentContext(input)).toThrow()
    }
  })

  it('translates filter labels without changing established URL or Shopify filter values', () => {
    const spec = mapShopifySpecData([{ id: 'filter.v.option.colour', label: '색상', values: [{ label: '검정', input: JSON.stringify({ variantOption: { name: 'Colour', value: 'Black' } }) }] }])
    expect(spec.facets[0]).toMatchObject({ name: '색상', optionName: 'Colour', values: [{ id: 'Black', label: '검정' }] })
    expect(toShopifyCollectionFilters({ page: 1, sort: 'featured', specs: { '5': ['11'] } }, spec.facets)).toEqual([{ variantOption: { name: 'Colour', value: 'Black' } }])
  })

  it('localizes rich links while preserving image URLs and policy anchors', () => {
    const localized = localizeShopifyContentLinks({ bodyHtml: '<a href="/en/products/gloves?a=1&amp;b=2#fit">Gloves</a><a href="#section">Jump</a>', image: { url: 'https://ozero.com/image.jpg' }, button: { label: 'About', url: 'https://ozero.com/pages/about' } }, ['ozero.com'], 'ja')
    expect(localized.bodyHtml).toContain('/ja/product/gloves?a=1&amp;b=2#fit')
    expect(localized.bodyHtml).toContain('href="#section"')
    expect(localized.image.url).toBe('https://ozero.com/image.jpg')
    expect(localized.button.url).toBe('/ja/about')
  })

  it('joins option identities by variant GID while rendering translated values', () => {
    const detail = mapShopifyProductDetail(translated, source)
    expect(detail.colors).toEqual([{ id: 'Black', name: '검정', swatch: '#1a1a1a' }])
    expect(detail.sizes).toEqual([{ id: 'M', label: '중간' }])
    expect(detail.variants[0]).toMatchObject({ skuId: 'gid://shopify/ProductVariant/1', colorId: 'Black', sizeId: 'M' })
    expect(detail.descriptionHtml).toContain('<h2>제품 특징</h2>')
    expect(detail.descriptionHtml).not.toContain('script')
  })

  it('queries identity baseline in the same country and never resurrects a missing localized product', async () => {
    const query = vi.fn().mockImplementation(async (_query, variables) => ({ product: variables.language === 'EN' ? source : translated }))
    const request = { operation: 'product' as const, handle: 'gloves', first: 24, reverse: false, country: 'KR', language: 'KO' }
    await fetchShopifyCatalog(request, { query })
    expect(query.mock.calls.map(call => [call[1].country, call[1].language])).toEqual([['KR', 'KO'], ['KR', 'EN']])
    query.mockReset().mockResolvedValue({ product: null })
    await expect(fetchShopifyCatalog(request, { query })).resolves.toEqual({ product: null })
    expect(query).toHaveBeenCalledTimes(1)
    query.mockReset().mockRejectedValue(new Error('upstream'))
    await expect(fetchShopifyCatalog(request, { query })).rejects.toThrow('upstream')
  })

  it('passes both context variables to CMS queries', async () => {
    const query = vi.fn().mockResolvedValue({ metaobjects: { nodes: [] } })
    await fetchShopifyHomeBannerMetaobjects({ query }, { country: 'KR', language: 'KO' })
    expect(query).toHaveBeenCalledWith(expect.stringContaining('@inContext(country: $country, language: $language)'), expect.objectContaining({ country: 'KR', language: 'KO' }))
  })

  it('converts Shopify product links and retains external hosts and suffixes', () => {
    const links = mapShopifyMenuLinks([{ title: '장갑', url: 'https://ozero.com/en-us/products/gloves?variant=1#fit' }, { title: 'Other', url: 'https://other.myshopify.com/products/gloves' }], ['ozero.com'], 'ko')
    expect(links[0]).toMatchObject({ to: '/ko/product/gloves?variant=1#fit', external: false })
    expect(links[1]).toMatchObject({ to: 'https://other.myshopify.com/products/gloves', external: true })
  })
})
