import { describe, expect, it } from 'vitest'
import { createGtmSink } from '../../../services/analytics/gtm.sink'

describe('GTM boundary', () => {
  it('clears previous ecommerce and parameters before every event', () => {
    const messages: Record<string, unknown>[] = []
    const sink = createGtmSink(value => { messages.push(value) })
    sink.send({ name: 'add_to_cart', params: { items: [{ item_id: '10' }], value: 20, currency: 'USD', page_title: 'Gloves' } })
    sink.send({ name: 'search', params: { search_term: 'gloves' } })
    expect(messages).toEqual([
      { ecommerce: null, ozero_params: null },
      { event: 'ozero_add_to_cart', ecommerce: { items: [{ item_id: '10' }], value: 20, currency: 'USD' }, ozero_params: { page_title: 'Gloves' } },
      { ecommerce: null, ozero_params: null },
      { event: 'ozero_search', ozero_params: { search_term: 'gloves' } },
    ])
  })
  it('does not accept checkout-owned or arbitrary events', () => {
    const messages: unknown[] = []
    const sink = createGtmSink(value => { messages.push(value) })
    for (const name of ['purchase', 'add_shipping_info', 'unknown']) sink.send({ name, params: {} })
    expect(messages).toEqual([])
  })
  it('forwards begin_checkout with the ecommerce payload', () => {
    const messages: Record<string, unknown>[] = []
    const sink = createGtmSink(value => { messages.push(value) })
    sink.send({ name: 'begin_checkout', params: { items: [{ item_id: '10' }], value: 20, currency: 'USD', page_title: 'Cart' } })
    expect(messages).toEqual([
      { ecommerce: null, ozero_params: null },
      { event: 'ozero_begin_checkout', ecommerce: { items: [{ item_id: '10' }], value: 20, currency: 'USD' }, ozero_params: { page_title: 'Cart' } },
    ])
  })
})
