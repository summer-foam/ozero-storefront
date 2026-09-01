// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'

const categoriesMock = vi.hoisted(() => vi.fn())
mockNuxtImport('getCategories', () => categoriesMock)

describe('useCollectionsIndex', () => {
  it('loads the category hierarchy through the stable category adapter', async () => {
    categoriesMock.mockResolvedValue([
      {
        id: 1,
        keyName: 'gloves',
        name: 'Gloves',
        childeCategroys: [{ id: 2, keyName: 'winter', name: 'Winter', productCount: 8 }],
      },
    ])
    const { useCollectionsIndex } = await import('../../../composables/useCollectionsIndex')
    const index = await useCollectionsIndex()

    await expect.poll(() => index.categories.value.length).toBe(1)
    expect(index.categories.value[0]?.children?.[0]).toEqual({
      id: '2',
      slug: 'winter',
      title: 'Winter',
      productCount: 8,
    })
  })
})
