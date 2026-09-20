import { describe, expect, it, vi } from 'vitest'
import { createSeventeenTrackClient } from '../../../server/utils/seventeen-track/client'

const ok = { code: 0, data: { accepted: [], rejected: [] } }
describe('17TRACK transport', () => {
  it('uses the fixed v2.4 HTTPS API, server token, a bounded timeout and no automatic retries', async () => {
    const fetcher = vi.fn().mockResolvedValue(ok)
    await createSeventeenTrackClient('private-key', fetcher as never)('gettrackinfo', [{ number: 'TRACK123' }])
    expect(fetcher).toHaveBeenCalledWith('https://api.17track.net/track/v2.4/gettrackinfo', expect.objectContaining({ method: 'POST', headers: { '17token': 'private-key', 'content-type': 'application/json' }, body: [{ number: 'TRACK123' }], retry: 0, timeout: 4000, redirect: 'error' }))
  })
  it('spaces requests and rejects an overloaded queue without unbounded waits', async () => {
    vi.useFakeTimers()
    try {
      const fetcher = vi.fn().mockResolvedValue(ok)
      const request = createSeventeenTrackClient('key', fetcher as never)
      const work = Array.from({ length: 6 }, () => request('gettrackinfo', [{ number: 'TRACK123' }]).catch(() => 'busy'))
      await vi.advanceTimersByTimeAsync(0)
      expect(fetcher).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(350)
      expect(fetcher).toHaveBeenCalledTimes(2)
      await vi.runAllTimersAsync()
      const results = await Promise.all(work)
      expect(results.filter(value => value === 'busy').length).toBeGreaterThan(0)
    } finally { vi.useRealTimers() }
  })
  it('sanitizes fetch errors and cools down after rate limiting', async () => {
    const fetcher = vi.fn().mockRejectedValue({ statusCode: 429, message: 'PRIVATE TOKEN' })
    const request = createSeventeenTrackClient('key', fetcher as never)
    await expect(request('gettrackinfo', [{ number: 'TRACK123' }])).rejects.toThrow('Tracking service unavailable')
    await expect(request('gettrackinfo', [{ number: 'TRACK123' }])).rejects.toThrow('Tracking service unavailable')
    expect(fetcher).toHaveBeenCalledTimes(1)
  })
})
