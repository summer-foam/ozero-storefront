import { describe, it, expect } from 'vitest'
import { productRoute } from '../../../utils/route'

describe('productRoute', () => {
  it('builds a product path from a slug', () => {
    expect(productRoute('my-shoe')).toBe('/product/my-shoe')
  })
})
