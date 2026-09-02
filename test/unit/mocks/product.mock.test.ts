import { describe, expect, it } from 'vitest'
import { mapProductCard, mapProductDetail } from '../../../services/adapters/product.adapter'
import {
  fetchRawProduct,
  isCompleteMockProduct,
  listMockProducts,
  listProductSlugs,
  MOCK_PRODUCT_SURFACES,
} from '../../../services/mock/product.mock'

describe('mock product catalog', () => {
  it('backs every clickable mock card with a matching, complete PDP', () => {
    for (const surface of MOCK_PRODUCT_SURFACES) {
      for (const rawCard of listMockProducts(surface)) {
        const card = mapProductCard(rawCard)
        const rawDetail = fetchRawProduct(card.slug)
        const detail = mapProductDetail(rawDetail)

        expect(rawDetail, `${surface}:${card.slug}`).not.toBeNull()
        expect(isCompleteMockProduct(rawDetail), `${surface}:${card.slug}`).toBe(true)
        expect(detail).toMatchObject({
          slug: card.slug,
          title: card.title,
          image: card.image,
          price: card.price,
          currency: card.currency,
        })
        expect(detail.description, `${surface}:${card.slug} description`).not.toBe('')
        expect(detail.variants.every(variant => Boolean(variant.skuId)), `${surface}:${card.slug} SKU`).toBe(true)
      }
    }
  })

  it('publishes only unique, complete products to the sitemap source', () => {
    const slugs = listProductSlugs()
    const skuIds = new Set<string>()
    const seoFingerprints = new Set<string>()

    expect(slugs.length).toBeGreaterThan(40)
    expect(new Set(slugs).size).toBe(slugs.length)

    for (const slug of slugs) {
      const raw = fetchRawProduct(slug)
      const detail = mapProductDetail(raw)

      expect(isCompleteMockProduct(raw), slug).toBe(true)
      for (const variant of detail.variants) {
        expect(skuIds.has(variant.skuId), `duplicate SKU ${variant.skuId}`).toBe(false)
        skuIds.add(variant.skuId)
      }

      const fingerprint = [detail.title, detail.description, detail.image, detail.price, detail.variants[0]?.skuId].join('|')
      expect(seoFingerprints.has(fingerprint), `duplicate PDP content for ${slug}`).toBe(false)
      seoFingerprints.add(fingerprint)
    }
  })

  it('removes placeholder and duplicate slugs instead of falling back to another product', () => {
    expect(fetchRawProduct('not-a-real-product')).toBeNull()
    expect(fetchRawProduct('thermal-pro-glove')).toBeNull()
    expect(fetchRawProduct('touchscreen-gloves')).toBeNull()
    expect(fetchRawProduct('ski-gloves')).toBeNull()
    expect(listProductSlugs()).not.toEqual(expect.arrayContaining([
      'thermal-pro-glove',
      'touchscreen-gloves',
      'ski-gloves',
    ]))
  })

  it('rewrites cards that used duplicate slugs to their canonical products', () => {
    const homeSlugs = listMockProducts('home').map(product => mapProductCard(product).slug)

    expect(homeSlugs).toContain('touchscreen-running-gloves')
    expect(homeSlugs).toContain('insulated-ski-gloves')
    expect(homeSlugs).not.toContain('touchscreen-gloves')
    expect(homeSlugs).not.toContain('ski-gloves')
  })

  it('hydrates the PDP rating from the matching mock review fixture', () => {
    const detail = mapProductDetail(fetchRawProduct('alpine-insulated-glove'))

    expect(detail.rating).toEqual({ average: 4.8, count: 5 })
    expect(detail.currency).toBe('USD')
  })
})
