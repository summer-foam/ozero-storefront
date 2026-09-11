import { stat } from 'node:fs/promises'
import { relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('local search preview fixtures', () => {
  it('filters and paginates local products without calling the network in mock mode', async () => {
    const { createSearchApi } = await import('../../../services/mock/search-api.mock')
    const { searchProducts, getSearchDiscovery } = createSearchApi()

    const result = await searchProducts({ keyWord: 'GLOVE', pageIndex: 1, pageSize: 2 })
    const discovery = await getSearchDiscovery()

    expect(result.models.productModels).toHaveLength(2)
    expect(result.models.totalCount).toBeGreaterThan(2)
    expect(result.models.pageCount).toBeGreaterThan(1)
    expect(discovery.words).toContain('winter gloves')
  })

  it('publishes mock discovery product images that exist under public', async () => {
    const { createSearchApi } = await import('../../../services/mock/search-api.mock')
    const { getSearchDiscovery } = createSearchApi()

    const discovery = await getSearchDiscovery()
    const publicRoot = resolve(process.cwd(), 'public')
    expect(discovery.products.length).toBeGreaterThan(0)
    const imageChecks = discovery.products.map(async (product) => {
      const imagePath = resolve(publicRoot, product.coverImage.replace(/^[\\/]+/, ''))
      expect(relative(publicRoot, imagePath)).not.toMatch(/^\.\.(?:[\\/]|$)/)
      expect((await stat(imagePath)).isFile()).toBe(true)
    })

    await Promise.all(imageChecks)
  })

})
