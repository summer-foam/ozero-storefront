// @vitest-environment nuxt

import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import type { Announcement } from '../../../types/announcement'
import { useAnnouncementBar } from '../../../composables/useAnnouncementBar'

type AnnouncementBarState = ReturnType<typeof useAnnouncementBar>

const announcements: Announcement[] = [
  { id: 'shipping', text: 'Free shipping over USD 100+', subText: '', textColor: '', cta: { to: '/collections/sale', external: false } },
  { id: 'social', text: 'Post on socials, unlock exclusive discounts', subText: '', textColor: '', cta: { to: '/blog', external: false } },
  { id: 'returns', text: 'Free returns for 30 days', subText: '', textColor: '', cta: null },
]

async function mountAnnouncementBar() {
  let bar!: AnnouncementBarState
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      bar = useAnnouncementBar(() => announcements)
      return () => null
    },
  }))
  await nextTick()
  return { bar, wrapper }
}

describe('useAnnouncementBar', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('exposes supplied announcements and starts visible', async () => {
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
