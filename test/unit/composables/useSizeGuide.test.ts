// @vitest-environment nuxt
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useSizeGuide } from '~~/composables/useSizeGuide'
import { SIZE_GUIDE_GROUPS } from '~~/data/size-guide.seed'
import type { SizeGuideResponse } from '~~/types/size-guide'

const mocks = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('~~/services/api/size-guide', () => ({ getSizeGuide: mocks.get }))
let scope = effectScope()
const response = (): SizeGuideResponse => ({ groups: [...SIZE_GUIDE_GROUPS], fetchedAt: Date.now() })

describe('shared Shopify size guide', () => {
  beforeEach(() => {
    clearNuxtData('shopify-size-guide')
    scope = effectScope()
    mocks.get.mockReset().mockImplementation(async () => response())
  })
  afterEach(() => { scope.stop(); vi.restoreAllMocks() })

  it('loads lazily, shares concurrent requests and cached data between consumers, and refreshes after expiry', async () => {
    const first = scope.run(() => useSizeGuide())!
    const second = scope.run(() => useSizeGuide())!
    expect(mocks.get).not.toHaveBeenCalled()
    let resolve!: (data: SizeGuideResponse) => void
    mocks.get.mockImplementationOnce(() => new Promise<SizeGuideResponse>((done) => { resolve = done }))
    const firstLoad = first.load()
    const secondLoad = second.load()
    await vi.waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(1))
    expect(first.loading.value).toBe(true)
    resolve(response())
    await Promise.all([firstLoad, secondLoad])
    expect(second.groups.value).toHaveLength(3)
    await second.load()
    expect(mocks.get).toHaveBeenCalledTimes(1)
    const now = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(now + 60_001)
    await second.load()
    expect(mocks.get).toHaveBeenCalledTimes(2)
  })

  it('exposes failure without seeded data and lets the user retry successfully', async () => {
    mocks.get.mockRejectedValueOnce(new Error('offline'))
    const guide = scope.run(() => useSizeGuide())!
    await guide.load()
    expect(guide.error.value).toBe(true)
    expect(guide.groups.value).toEqual([])
    await guide.refresh()
    expect(guide.error.value).toBe(false)
    expect(guide.groups.value).toHaveLength(3)
  })
})
