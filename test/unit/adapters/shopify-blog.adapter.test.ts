import { describe, expect, it } from 'vitest'
import { VIP_PRIVATE_PRODUCT_HANDLES } from '../../../config/vip-campaign'
import { blogLink, mapRelatedProducts, mapShopifyArticle, type ShopifyArticle } from '../../../services/adapters/shopify-blog.adapter'

const article = (changes: Partial<ShopifyArticle> = {}): ShopifyArticle => ({ id: 'a1', handle: 'care-guide', title: 'Care guide', contentHtml: '<h2>Care</h2><p>Keep gloves clean.</p>', publishedAt: '2026-01-01T00:00:00Z', tags: ['category:care'], ...changes })
describe('Shopify article boundary', () => {
  it('accepts exactly 1 MiB and rejects larger UTF-8 bodies before parsing', () => {
    const limit = 1024 * 1024
    expect(mapShopifyArticle(article({ contentHtml: 'a'.repeat(limit) }))).not.toBeNull()
    expect(() => mapShopifyArticle(article({ contentHtml: 'a'.repeat(limit + 1) }))).toThrow('exceeds size limit')
    const unicode = '雪'.repeat(Math.ceil(limit / 3))
    expect(unicode.length).toBeLessThan(limit)
    expect(() => mapShopifyArticle(article({ contentHtml: unicode }))).toThrow('exceeds size limit')
  })
  it('rejects future, empty and malformed articles', () => {
    expect(mapShopifyArticle(article({ publishedAt: '2099-01-01' }))).toBeNull()
    expect(mapShopifyArticle(article({ contentHtml: '<script>alert(1)</script>' }))).toBeNull()
    expect(() => mapShopifyArticle(article({ handle: '../private' }))).toThrow('Invalid blog article')
    expect(() => mapShopifyArticle(article({ publishedAt: 'invalid' }))).toThrow('Invalid blog article')
  })
  it('removes executable markup and generates unique anchors for repeated headings', () => {
    const post = mapShopifyArticle(article({ contentHtml: '<h2>Care</h2><h2>Care</h2><script>bad()</script><p onclick="bad()">Hello <a href="javascript:bad()">link</a></p><img src="https://cdn.shopify.com/a.jpg" onerror="bad()"><iframe src="https://evil.test"></iframe>' }))!
    expect(post.contents.map(item => item.id)).toEqual(['article-section-1', 'article-section-2'])
    expect(JSON.stringify(post.body)).not.toMatch(/onclick|onerror|javascript:|iframe|bad\(/)
    expect(post.body.find(node => node.tag === 'img')?.attrs?.src).toBe('https://cdn.shopify.com/a.jpg')
  })
  it('maps owned Shopify links while retaining external destinations', () => {
    expect(blogLink('https://store.myshopify.com/products/glove?x=1', ['store.myshopify.com'], 'journal')).toBe('/product/glove?x=1')
    expect(blogLink('/blogs/journal/care-guide#care', [], 'journal')).toBe('/blog/care-guide#care')
    expect(blogLink('https://other.test/products/glove', [], 'journal')).toBe('https://other.test/products/glove')
    expect(blogLink('javascript:alert(1)', [], 'journal')).toBe('')
  })
  it('provides stable metadata without fabricated modification dates', () => {
    const post = mapShopifyArticle(article())!
    expect(post.category).toBe('care')
    expect(post.author).toBe('OZERO')
    expect(post.seo.description).toContain('Keep gloves clean')
    expect(post).not.toHaveProperty('updatedAt')
    expect(post.products).toEqual([])
  })
  it('retains original heading and named anchors without generated ID collisions', () => {
    const post = mapShopifyArticle(article({ contentHtml: '<a href="#care">Care</a><h2 id="care">Care</h2><h2>New</h2><p id="article-section-2">Target</p><a name="legacy"></a><a href="#legacy">Legacy</a><h2 id="care">Duplicate</h2>' }))!
    expect(post.contents.map(item => item.id)).toEqual(['care', 'article-section-3', 'article-section-4'])
    expect(post.body[0]?.attrs?.href).toBe('#care')
    expect(post.body[4]?.attrs?.id).toBe('legacy')
    expect(post.body[5]?.attrs?.href).toBe('#legacy')
  })
  it('omits private products and tolerates malformed optional product metadata', () => {
    const product = { id: 'p1', handle: 'public-glove', title: 'Public glove' }
    const post = mapShopifyArticle(article({ relatedProducts: { references: { nodes: [
      ...VIP_PRIVATE_PRODUCT_HANDLES.map(handle => ({ ...product, handle })),
      product,
      null as unknown as typeof product,
    ] } } }))!
    expect(post.products.map(item => item.slug)).toEqual(['public-glove'])
    expect(mapShopifyArticle(article({ relatedProducts: { references: { nodes: {} as never } } }))?.products).toEqual([])
  })
})

describe('Shopify related product price', () => {
  const product = { id: 'p1', handle: 'public-glove', title: 'Public glove', featuredImage: { url: 'https://cdn.shopify.com/glove.jpg' } }
  const mappedProduct = { id: product.id, slug: product.handle, title: product.title, image: product.featuredImage.url }
  const minimum = { amount: '29.99', currencyCode: 'usd' }

  it.each([
    { label: 'a single valid price', max: undefined, hasRange: false },
    { label: 'a higher price in the same currency', max: { amount: '49.99', currencyCode: 'USD' }, hasRange: true },
    { label: 'the same price', max: { amount: '29.99', currencyCode: 'USD' }, hasRange: false },
    { label: 'a maximum below the minimum', max: { amount: '19.99', currencyCode: 'USD' }, hasRange: false },
    { label: 'a higher price in another currency', max: { amount: '49.99', currencyCode: 'CAD' }, hasRange: false },
    { label: 'an invalid maximum', max: { amount: 'Infinity', currencyCode: 'USD' }, hasRange: false },
  ])('maps $label', ({ max, hasRange }) => {
    const nodes = [{ ...product, priceRange: { minVariantPrice: minimum, maxVariantPrice: max } }]
    expect(mapRelatedProducts({ references: { nodes } })).toEqual([
      { ...mappedProduct, price: { amount: 29.99, currencyCode: 'USD', hasRange } },
    ])
  })

  it.each([
    { label: 'missing price range', priceRange: undefined },
    { label: 'missing minimum', priceRange: { minVariantPrice: null, maxVariantPrice: minimum } },
    { label: 'negative amount', priceRange: { minVariantPrice: { ...minimum, amount: '-1' } } },
    { label: 'NaN amount', priceRange: { minVariantPrice: { ...minimum, amount: Number.NaN } } },
    { label: 'blank amount', priceRange: { minVariantPrice: { ...minimum, amount: ' ' } } },
    ...['0', '0.00', '-0', -0, '1e2', '0x10', '+29.99'].map(amount => ({
      label: `invalid decimal amount ${Object.is(amount, -0) ? '-0 (number)' : JSON.stringify(amount)}`,
      priceRange: { minVariantPrice: { ...minimum, amount } },
    })),
    { label: 'invalid currency code', priceRange: { minVariantPrice: { ...minimum, currencyCode: 'US$' } } },
  ])('keeps the product with $label', ({ priceRange }) => {
    const nodes = [{ ...product, priceRange }]
    const products = mapRelatedProducts({ references: { nodes } })
    expect(products).toEqual([mappedProduct])
    expect(products[0]).not.toHaveProperty('price')
  })
})
