import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  getMockCollectionCategoryKeys,
  resolveStorefrontCollection,
} from '../../../config/storefront-collections'

const collectionLinkSources = [
  '../../../components/layout/AppHeader.vue',
  '../../../components/layout/AppFooter.vue',
  '../../../services/mocks/home.fixture.json',
  '../../../services/mocks/announcements.fixture.json',
  '../../../services/mocks/collection-products.fixture.json',
]

describe('storefront collection registry', () => {
  it('resolves deliberate storefront routes but not arbitrary unknown slugs', () => {
    expect(resolveStorefrontCollection('women')).toMatchObject({ slug: 'women', title: 'Women' })
    expect(resolveStorefrontCollection('men')).toMatchObject({ slug: 'men', title: 'Men' })
    expect(resolveStorefrontCollection('not-a-real-collection')).toBeNull()
  })

  it('covers every direct collection link shipped by the storefront', () => {
    const linkedSlugs = new Set<string>()

    for (const relativePath of collectionLinkSources) {
      const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8')
      for (const match of source.matchAll(/\/collections\/([a-z0-9-]+)/g)) {
        linkedSlugs.add(match[1]!)
      }
    }

    expect([...linkedSlugs].sort()).not.toEqual([])
    expect([...linkedSlugs].filter(slug => !resolveStorefrontCollection(slug))).toEqual([])
  })

  it('defines deterministic mock grouping for audience collections', () => {
    expect(getMockCollectionCategoryKeys('women')).toEqual([
      'winter-gloves',
      'sport',
      'accessories',
      'work',
    ])
    expect(getMockCollectionCategoryKeys('sale')).toEqual([])
    expect(getMockCollectionCategoryKeys('unknown')).toBeUndefined()
  })
})
