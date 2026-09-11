import { afterEach, describe, expect, it, vi } from 'vitest'
import { createVisibilityTimer } from '../../../services/analytics/visibility'

afterEach(() => vi.useRealTimers())
describe('visible product exposure', () => {
  it('requires at least half visible continuously for 250ms', () => {
    vi.useFakeTimers(); const expose = vi.fn()
    const timer = createVisibilityTimer(expose)
    timer.update(0.49, true); vi.advanceTimersByTime(500); expect(expose).not.toHaveBeenCalled()
    timer.update(0.5, true); vi.advanceTimersByTime(249); expect(expose).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1); expect(expose).toHaveBeenCalledOnce()
  })
  it('restarts visibility duration after leaving, consent changes or a new list view', () => {
    vi.useFakeTimers(); const expose = vi.fn()
    const timer = createVisibilityTimer(expose)
    timer.update(1, true); vi.advanceTimersByTime(200); timer.update(0, true)
    vi.advanceTimersByTime(300); expect(expose).not.toHaveBeenCalled()
    timer.update(1, true); vi.advanceTimersByTime(200); timer.update(1, false)
    vi.advanceTimersByTime(300); expect(expose).not.toHaveBeenCalled()
    timer.update(1, true); vi.advanceTimersByTime(250); expect(expose).toHaveBeenCalledOnce()
    timer.reset(); timer.update(1, true); vi.advanceTimersByTime(250); expect(expose).toHaveBeenCalledTimes(2)
    timer.dispose(); timer.update(1, true); vi.advanceTimersByTime(250); expect(expose).toHaveBeenCalledTimes(2)
  })
})
