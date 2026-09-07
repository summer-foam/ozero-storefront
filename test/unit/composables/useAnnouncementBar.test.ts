// @vitest-environment nuxt

import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import type { RawBroadcast } from '../../../services/adapters/announcement.adapter'
import { useAnnouncementBar } from '../../../composables/useAnnouncementBar'

const announcementMocks = vi.hoisted(() => ({
  getBroadcasts: vi.fn<() => Promise<RawBroadcast[]>>(),
}))

mockNuxtImport('getBroadcasts', () => announcementMocks.getBroadcasts)

type AnnouncementBarState = ReturnType<typeof useAnnouncementBar>

const broadcasts: RawBroadcast[] = [
  { title: 'Free shipping over USD 100+', linkUrl: '/collections/sale', positionKey: 'Top' },
  { title: 'Post on socials, unlock exclusive discounts', linkUrl: '/blog', positionKey: 'Top' },
  { title: 'Free returns for 30 days', positionKey: 'Top' },
]

async function mountAnnouncementBar() {
  let bar!: AnnouncementBarState
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      bar = useAnnouncementBar()
      return () => null
    },
  }))
  await nextTick()
  return { bar, wrapper }
}

describe('useAnnouncementBar', () => {
  beforeEach(async () => {
    vi.useFakeTimers()
    localStorage.clear()
    announcementMocks.getBroadcasts.mockResolvedValue(broadcasts)
    await clearNuxtData('announcement-bar:en-US:USD')
  })

  afterEach(async () => {
    vi.useRealTimers()
    vi.clearAllMocks()
    await clearNuxtData('announcement-bar:en-US:USD')
  })

  it('loads mapped announcements and starts visible', async () => {
    const { bar, wrapper } = await mountAnnouncementBar()

    expect(bar.visible.value).toBe(true)
    expect(bar.items.value.map(item => item.text)).toEqual([
      'Free shipping over USD 100+',
      'Post on socials, unlock exclusive discounts',
      'Free returns for 30 days',
    ])

    wrapper.unmount()
  })

  it('persists dismissal by content and hides the same content on the next mount', async () => {
    const first = await mountAnnouncementBar()

    first.bar.dismiss()
    expect(first.bar.visible.value).toBe(false)
    expect(localStorage.getItem('ozero:announcement-dismissed:en')).toBeTruthy()
    first.wrapper.unmount()

    await clearNuxtData('announcement-bar:en-US:USD')
    const second = await mountAnnouncementBar()

    expect(second.bar.visible.value).toBe(false)
    second.wrapper.unmount()
  })

  it('rotates multiple announcements and respects pause and resume', async () => {
    const { bar, wrapper } = await mountAnnouncementBar()

    expect(bar.current.value).toBe(0)

    await vi.advanceTimersByTimeAsync(5000)
    expect(bar.current.value).toBe(1)

    bar.pause()
    await vi.advanceTimersByTimeAsync(5000)
    expect(bar.current.value).toBe(1)

    bar.resume()
    await vi.advanceTimersByTimeAsync(5000)
    expect(bar.current.value).toBe(2)

    wrapper.unmount()
  })
})
