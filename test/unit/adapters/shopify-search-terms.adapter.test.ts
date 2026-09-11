import { describe, expect, it } from 'vitest'
import { mapShopifySearchTerms } from '../../../services/adapters/shopify-search-terms.adapter'

describe('Shopify popular search terms', () => {
  it('preserves merchant order while trimming and removing empty, non-text and duplicate entries', () => {
    expect(mapShopifySearchTerms({ type: 'list.single_line_text_field', value: '[" Work Gloves ","",42,"work gloves","Winter Gloves"]' }))
      .toEqual(['Work Gloves', 'Winter Gloves'])
  })

  it.each([null, undefined, {}, { type: 'json', value: '["Gloves"]' },
    { type: 'list.single_line_text_field', value: 'broken' },
    { type: 'list.single_line_text_field', value: '"Gloves"' },
    { type: 'list.single_line_text_field', value: '[]' },
  ])('hides suggestions for missing or invalid configuration: %j', (field) => {
    expect(mapShopifySearchTerms(field)).toEqual([])
  })
})
