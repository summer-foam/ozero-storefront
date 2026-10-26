import { describe, expect, it, vi } from 'vitest'
import { createTrackingScheduler } from '../../../server/utils/tracking-sync/scheduler'

describe('tracking worker lifecycle', () => {
  it('recovers at startup, retries after failures and drains work on shutdown', async () => {
    vi.useFakeTimers()
    try {
      const tick = vi.fn().mockRejectedValueOnce(new Error('storage')).mockResolvedValue(undefined)
      const onError = vi.fn(), worker = createTrackingScheduler(tick, onError)
      await worker.start(); expect(tick).toHaveBeenCalledTimes(1); expect(onError).toHaveBeenCalledTimes(1)
      expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'storage' }), 'scheduler')
      await vi.advanceTimersByTimeAsync(30_000); expect(tick).toHaveBeenCalledTimes(2)
      await worker.stop(); await vi.advanceTimersByTimeAsync(60_000); expect(tick).toHaveBeenCalledTimes(2)
    } finally { vi.useRealTimers() }
  })
})
