import { describe, it, expect } from 'vitest'
import { findCategoryBySlug, mapCategory } from '../../../services/adapters/category.adapter'

describe('mapCategory', () => {
  it('maps backend fields to the stable Category shape', () => {
    expect(mapCategory({ id: 4, keyName: 'shoes', name: 'Shoes' })).toEqual({
      id: '4',
      slug: 'shoes',
      title: 'Shoes',
    })
  })

  it('falls back through the slug and title chains', () => {
    expect(mapCategory({ id: 4, title: 'T' })).toEqual({ id: '4', slug: '4', title: 'T' })
  })

  it('returns safe defaults for empty input', () => {
    expect(mapCategory(undefined)).toEqual({ id: '', slug: '', title: '' })
  })

  it('maps optional image and productCount when present', () => {
    expect(mapCategory({ id: 1, keyName: 'g', name: 'Gloves', imageUrl: 'https://cdn/g.jpg', productCount: 12 })).toEqual({
      id: '1',
      slug: 'g',
      title: 'Gloves',
      image: 'https://cdn/g.jpg',
      productCount: 12,
    })
  })

  it('maps seoDescription to description', () => {
    expect(mapCategory({ id: 2, keyName: 'winter-gloves', name: 'Winter Gloves', seoDescription: 'Warm gloves for cold days.' })).toEqual({
      id: '2',
      slug: 'winter-gloves',
      title: 'Winter Gloves',
      description: 'Warm gloves for cold days.',
    })
  })

  it('recursively maps child categories and finds a nested slug', () => {
    const category = mapCategory({
      id: 1,
      keyName: 'gloves',
      name: 'Gloves',
      childeCategroys: [
        { id: 2, keyName: 'winter-gloves', name: 'Winter Gloves', productCount: 8 },
      ],
    })

    expect(category.children).toEqual([
      { id: '2', slug: 'winter-gloves', title: 'Winter Gloves', productCount: 8 },
    ])
    expect(findCategoryBySlug([category], 'winter-gloves')).toEqual(category.children?.[0])
  })
})
