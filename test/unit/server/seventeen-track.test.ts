import { describe, expect, it, vi } from 'vitest'
import { createSeventeenTrackService } from '../../../server/utils/seventeen-track/service'

const tracking = (number = 'TRACK123', company = '') => ({ number, company, url: 'https://carrier.example/track' })
const envelope = (accepted: unknown[] = [], rejected: unknown[] = []) => ({ code: 0, data: { accepted, rejected } })
const rejected = (number: string, code: number, carrier = 0) => ({ number, carrier, error: { code, message: 'private upstream message' } })
const detail = (number = 'TRACK123', carrier = 100) => ({ number, carrier, track_info: { latest_status: { status: 'InTransit' }, tracking: { providers: [{ provider: { name: 'Carrier' }, events: [{ time_utc: '2026-09-20T00:00:00Z', description: 'In transit' }] }] } } })

describe('17TRACK registration and retrieval', () => {
  it('reads before registration, registers only missing numbers and reuses pending/cache across simultaneous reads', async () => {
    let now = 0
    const request = vi.fn().mockResolvedValueOnce(envelope([], [rejected('TRACK123', -18019902)]))
      .mockResolvedValueOnce(envelope([{ number: 'TRACK123', carrier: 100 }]))
      .mockResolvedValueOnce(envelope([detail()]))
    const service = createSeventeenTrackService(request, { now: () => now })
    const [first, same] = await Promise.all([service.lookup([tracking()]), service.lookup([tracking()])])
    expect(first[0]?.timeline?.state).toBe('pending')
    expect(same).toEqual(first)
    expect(request.mock.calls.map(call => call[0])).toEqual(['gettrackinfo', 'register'])
    expect(request.mock.calls[1]?.[1]).toEqual([{ number: 'TRACK123', lang: 'en', translation_mode: 'UseDefaultLang' }])
    await service.lookup([tracking()])
    expect(request).toHaveBeenCalledTimes(2)
    now = 61_000
    const ready = await service.lookup([tracking()])
    expect(ready[0]?.timeline?.events[0]?.description).toBe('In transit')
    expect(request.mock.calls[2]?.[1]).toEqual([{ number: 'TRACK123', carrier: 100 }])
    await service.lookup([tracking()])
    expect(request).toHaveBeenCalledTimes(3)
  })
  it('does not register on auth, quota, transport or undocumented errors', async () => {
    for (const reply of [envelope([], [rejected('TRACK123', -18019908)]), { code: -18010002 }, envelope([], [rejected('TRACK123', -999)])]) {
      const request = vi.fn().mockResolvedValue(reply)
      expect((await createSeventeenTrackService(request).lookup([tracking()]))[0]?.timeline?.state).toBe('unavailable')
      expect(request).toHaveBeenCalledTimes(1)
    }
    const request = vi.fn().mockRejectedValue(new Error('SECRET'))
    const result = await createSeventeenTrackService(request).lookup([tracking()])
    expect(result[0]?.url).toBe('https://carrier.example/track')
    expect(JSON.stringify(result)).not.toContain('SECRET')
  })
  it('accepts duplicate registration and never silently chooses among ambiguous carriers', async () => {
    const request = vi.fn().mockResolvedValueOnce(envelope([], [rejected('TRACK123', -18019902)]))
      .mockResolvedValueOnce(envelope([], [rejected('TRACK123', -18019901, 100)]))
    expect((await createSeventeenTrackService(request).lookup([tracking()]))[0]?.timeline?.state).toBe('pending')
    const ambiguous = vi.fn().mockResolvedValue(envelope([detail('TRACK123', 100), detail('TRACK123', 200)]))
    expect((await createSeventeenTrackService(ambiguous).lookup([tracking()]))[0]?.timeline?.state).toBe('unavailable')
  })
  it('separates equal numbers belonging to different configured carriers', async () => {
    const request = vi.fn().mockResolvedValue(envelope([detail('TRACK123', 100), detail('TRACK123', 200)]))
    const result = await createSeventeenTrackService(request, { carrierCodes: { First: 100, Last: 200 } }).lookup([tracking('TRACK123', 'First'), tracking('TRACK123', 'Last')])
    expect(result.map(item => item.timeline?.carrierCode)).toEqual([100, 200])
    expect(request.mock.calls[0]?.[1]).toEqual([{ number: 'TRACK123', carrier: 100 }, { number: 'TRACK123', carrier: 200 }])
  })
  it('preserves working parcels on partial failures and rejects invalid numbers locally', async () => {
    const request = vi.fn().mockResolvedValue(envelope([detail()], [rejected('TRACK999', -18010019)]))
    const result = await createSeventeenTrackService(request).lookup([tracking(), tracking('TRACK999'), tracking('<bad>'), tracking('')])
    expect(result.map(item => item.timeline?.state)).toEqual(['ready', 'needs_info', 'unavailable', undefined])
    expect(request).toHaveBeenCalledTimes(1)
  })
  it('registers only the allowed tracking fields without customer contact data', async () => {
    const request = vi.fn().mockResolvedValueOnce(envelope([], [rejected('TRACK123', -18019902)]))
      .mockResolvedValueOnce(envelope([{ number: 'TRACK123', carrier: 100 }]))
    const result = await createSeventeenTrackService(request).lookup([tracking()])
    expect(request.mock.calls[0]?.[1]).toEqual([{ number: 'TRACK123' }])
    expect(request.mock.calls[1]?.[1][0]).toEqual({ number: 'TRACK123', lang: 'en', translation_mode: 'UseDefaultLang' })
    expect(JSON.stringify(result)).not.toContain('100-0001')
  })
  it('uses authorized private context only in registration and never returns it', async () => {
    const request = vi.fn().mockResolvedValueOnce(envelope([], [rejected('TRACK123', -18019902)]))
      .mockResolvedValueOnce(envelope([{ number: 'TRACK123', carrier: 100 }]))
    const result = await createSeventeenTrackService(request).lookup([tracking()], { postalCode: '100-0001', countryCode: 'JP', phoneLast4: '5678' })
    expect(request.mock.calls[0]?.[1]).toEqual([{ number: 'TRACK123' }])
    expect(request.mock.calls[1]?.[1][0]).toMatchObject({ destination_postal_code: '100-0001', destination_country: 'JP', phone_number_last_4: '5678' })
    expect(request.mock.calls[1]?.[1][0]).not.toHaveProperty('phone_number')
    expect(JSON.stringify(result)).not.toContain('100-0001')
    expect(JSON.stringify(result)).not.toContain('5678')
  })
  it('splits batches at 40 and deduplicates repeated parcel numbers', async () => {
    const request = vi.fn(async (_op, rows: { number: string }[]) => envelope(rows.map(row => detail(row.number))))
    const rows = Array.from({ length: 45 }, (_, i) => tracking('TRACK' + i))
    const result = await createSeventeenTrackService(request).lookup([...rows, rows[0]!])
    expect(request.mock.calls.map(call => call[1].length)).toEqual([40, 5])
    expect(result).toHaveLength(46)
    expect(result.every(item => item.timeline?.state === 'ready')).toBe(true)
  })
})
