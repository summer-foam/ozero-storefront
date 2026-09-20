// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ShipmentTimeline from '~~/components/order/ShipmentTimeline.vue'
import type { ShipmentTimeline as Timeline } from '~~/types/shipment-tracking'
const base: Timeline = { state: 'ready', status: 'InTransit', carrierCode: 100, updatedAt: '2026-09-20T00:00:00Z', events: [] }
describe('shipment timeline', () => {
  it('renders the whole history as text, never HTML, with labeled UTC timestamps', () => {
    const events = Array.from({ length: 12 }, (_, i) => ({ occurredAt: '2026-09-19T12:00:00Z', rawTime: '', description: i === 0 ? '<script>alert(1)</script>' : 'Event ' + i, translation: null, location: 'Tokyo', carrier: 'Carrier' }))
    const view = mount(ShipmentTimeline, { props: { timeline: { ...base, events } } })
    expect(view.findAll('li')).toHaveLength(12)
    expect(view.find('script').exists()).toBe(false)
    expect(view.text()).toContain('<script>alert(1)</script>')
    expect(view.text()).toContain('UTC')
    expect(view.text()).toContain('Tokyo')
  })
  it.each(['pending', 'unavailable', 'needs_info'] as const)('shows an honest %s state instead of a fabricated timeline', state => {
    const view = mount(ShipmentTimeline, { props: { timeline: { ...base, state } } })
    expect(view.find('[role="status"]').exists()).toBe(true)
    expect(view.findAll('li')).toHaveLength(0)
  })
})
