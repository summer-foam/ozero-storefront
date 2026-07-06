// @vitest-environment nuxt

import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import type { RawBroadcast } from '../../../services/adapters/announcement.adapter'
import { useAnnouncementBar } from '~~/composables/useAnnouncementBar'
import { useCookieConsent } from '~~/composables/useCookieConsent'
import { CONSENT_COOKIE_NAME } from '~~/config/consent'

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
    document.cookie = `${CONSENT_COOKIE_NAME}=; Max-Age=0; path=/`
    useState('ozero-cookie-consent-state').value = null
    useState('ozero-cookie-preference-center-open').value = false
    announcementMocks.getBroadcasts.mockResolvedValue(broadcasts)
    await clearNuxtData('announcement-bar')
  })

  afterEach(async () => {
    vi.useRealTimers()
    vi.clearAllMocks()
    await clearNuxtData('announcement-bar')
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

  it('persists dismissal by content and hides the same content on the next mount when preferences consent is granted', async () => {
    useCookieConsent().savePreferences({ preferences: true, analytics: false, marketing: false })
    const first = await mountAnnouncementBar()

    first.bar.dismiss()
    expect(first.bar.visible.value).toBe(false)
    expect(localStorage.getItem('ozero:announcement-dismissed')).toBeTruthy()
    first.wrapper.unmount()

    await clearNuxtData('announcement-bar')
    const second = await mountAnnouncementBar()

    expect(second.bar.visible.value).toBe(false)
    second.wrapper.unmount()
  })

  it('does not persist dismissal before preferences consent', async () => {
    const first = await mountAnnouncementBar()

    first.bar.dismiss()
    expect(first.bar.visible.value).toBe(false)
    expect(localStorage.getItem('ozero:announcement-dismissed')).toBeNull()
    first.wrapper.unmount()

    await clearNuxtData('announcement-bar')
    const second = await mountAnnouncementBar()

    expect(second.bar.visible.value).toBe(true)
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
