import { describe, expect, it, vi } from 'vitest'
import { enrichOrderShipments } from '../../../server/utils/seventeen-track/runtime'
const request = vi.hoisted(() => vi.fn())
vi.mock('../../../server/utils/seventeen-track/client', () => ({ createSeventeenTrackClient: () => request }))
const tracking = { number: 'TRACK123', company: 'Carrier', url: 'https://carrier.example' }
describe('authorized shipment enrichment', () => {
  it.each(['{"4PX":190094}', { '4PX': 190094 }])('accepts carrier configuration as JSON or a Nitro-decoded object: %j', async carrierCodes => {
    request.mockReset().mockResolvedValue({ code: 0, data: { accepted: [{ number: 'TRACK123', carrier: 190094 }], rejected: [] } })
    const shipments = [{ status: 'SUCCESS', tracking: [{ ...tracking, company: '4PX' }] }]
    await enrichOrderShipments(shipments, { apiKey: String(typeof carrierCodes), carrierCodes })
    expect(request).toHaveBeenCalledWith('gettrackinfo', [{ number: 'TRACK123', carrier: 190094 }])
    expect(shipments[0]?.tracking[0]).toHaveProperty('timeline.state', 'pending')
  })
  it('is disabled without a private key, and skips cancelled shipments and missing numbers', async () => {
    const shipments = [{ status: 'SUCCESS', tracking: [{ ...tracking }] }]
    await enrichOrderShipments(shipments, undefined)
    expect(shipments[0]?.tracking[0]).not.toHaveProperty('timeline')
    const lookup = vi.fn()
    await enrichOrderShipments([{ status: 'CANCELLED', tracking: [tracking] }, { status: 'SUCCESS', tracking: [{ ...tracking, number: '' }] }], { apiKey: 'key' }, { lookup })
    expect(lookup).not.toHaveBeenCalled()
  })
  it('enriches every active parcel in one lookup and isolates integration failures', async () => {
    const shipments = [{ status: 'SUCCESS', tracking: [tracking] }, { status: 'SUCCESS', tracking: [{ ...tracking, number: 'TRACK999' }] }]
    const lookup = vi.fn().mockImplementation(async rows => rows.map((row: object) => ({ ...row, timeline: { state: 'pending' } })))
    await enrichOrderShipments(shipments, { apiKey: 'key' }, { lookup })
    expect(lookup).toHaveBeenCalledTimes(1)
    expect(shipments[1]?.tracking[0]).toHaveProperty('timeline.state', 'pending')
    lookup.mockRejectedValue(new Error('PRIVATE'))
    await expect(enrichOrderShipments(shipments, { apiKey: 'key' }, { lookup })).resolves.toBeUndefined()
    expect(shipments[0]?.tracking[0]).toHaveProperty('timeline.state', 'unavailable')
  })
})
