import { describe, expect, it } from 'vitest'
import { policyPages } from '~~/data/support'

describe('policyPages', () => {
  it('includes compliance policy pages', () => {
    expect(policyPages.cookies.title).toBe('Cookie Policy')
    expect(policyPages.accessibility.title).toBe('Accessibility Statement')
  })

  it('keeps section slugs unique for every policy', () => {
    for (const policy of Object.values(policyPages)) {
      const slugs = policy.sections.map((section) => section.slug)
      expect(new Set(slugs).size).toBe(slugs.length)
    }
  })

  it('documents the storefront cookie and storage inventory', () => {
    const inventory = policyPages.cookies.sections.find((section) => section.slug === 'inventory')

    expect(inventory?.tableRows?.map((row) => row.name)).toEqual(expect.arrayContaining([
      'ozero_cookie_consent',
      'ozero_visitor_id',
      'ozero_cart_v1',
      'ozero_currency',
      'ozero:announcement-dismissed',
      'newsletter_popup_*',
    ]))
  })
})
