import { describe, it, expect } from 'vitest'
import { buildPageTitle } from '../../../utils/seo'

describe('buildPageTitle', () => {
  it('appends the brand suffix', () => {
    expect(buildPageTitle('Cart')).toBe('Cart | OZERO')
  })
})
