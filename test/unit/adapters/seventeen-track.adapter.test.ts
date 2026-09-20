import { describe, expect, it } from 'vitest'
import { mapSeventeenTrack } from '../../../services/adapters/seventeen-track.adapter'

const event = (date: string | null, description: string, location = '') => ({ time_utc: date, description, location })

describe('17TRACK public projection', () => {
  it('merges every carrier timeline, deduplicates events and sorts newest first', () => {
    const shared = event('2026-09-18T12:00:00Z', 'Departed', 'Tokyo')
    const result = mapSeventeenTrack({ carrier: 3011, track_info: {
      latest_status: { status: 'Delivered', sub_status: 'Delivered_Other' },
      shipping_info: { recipient_address: { street: 'PRIVATE ADDRESS' } },
      tracking: { providers: [
        { provider: { name: 'First carrier' }, latest_sync_time: '2026-09-20T00:00:00Z', events: [shared, event(null, 'Label created')] },
        { provider: { name: 'Last mile' }, events: [event('2026-09-19T00:00:00Z', 'Delivered', 'Osaka'), shared] },
      ] },
    } })
    expect(result.state).toBe('ready')
    expect(result.status).toBe('Delivered')
    expect(result.events.map(item => item.description)).toEqual(['Delivered', 'Departed', 'Label created'])
    expect(result.events[0]).toMatchObject({ location: 'Osaka', carrier: 'Last mile', occurredAt: '2026-09-19T00:00:00.000Z' })
    expect(result.updatedAt).toBe('2026-09-20T00:00:00.000Z')
    expect(JSON.stringify(result)).not.toContain('PRIVATE ADDRESS')
  })
  it('tolerates null fields and unknown future statuses without inventing a date or delivery', () => {
    expect(mapSeventeenTrack({ track_info: null })).toMatchObject({ state: 'pending', status: 'Unknown', events: [] })
    const result = mapSeventeenTrack({ track_info: { latest_status: { status: 'FutureStatus' }, tracking: { providers: [null, { events: [null, { time_iso: 'invalid', time_raw: { date: '2026-09-01', time: null }, description: 'Waiting' }] }] } } })
    expect(result).toMatchObject({ status: 'Unknown', events: [{ occurredAt: null, rawTime: '2026-09-01', description: 'Waiting' }] })
  })
  it('retains original text and optional translation without leaking other upstream fields', () => {
    const result = mapSeventeenTrack({ track_info: { latest_event: { time_iso: '2026-09-20T12:00:00+09:00', description: '<script>bad()</script>', description_translation: { lang: 'en', description: 'Delivered' } } } })
    expect(result.events[0]).toMatchObject({ description: '<script>bad()</script>', translation: { language: 'en', description: 'Delivered' } })
  })
})
