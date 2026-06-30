// @vitest-environment nuxt

import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { useNewsletterPopup } from '../../../composables/useNewsletterPopup'

type NewsletterPopupState = ReturnType<typeof useNewsletterPopup>

async function mountPopup() {
  let popup!: NewsletterPopupState
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      popup = useNewsletterPopup()
      return () => null
    },
  }))
  return { popup, wrapper }
}

describe('useNewsletterPopup', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('opens after the newsletter delay when it has not been dismissed', async () => {
    const { popup, wrapper } = await mountPopup()

    expect(popup.isOpen.value).toBe(false)

    await vi.advanceTimersByTimeAsync(7999)
    expect(popup.isOpen.value).toBe(false)

    await vi.advanceTimersByTimeAsync(1)
    expect(popup.isOpen.value).toBe(true)

    wrapper.unmount()
  })

  it('does not auto-open after it has been closed once', async () => {
    const first = await mountPopup()
    first.popup.open()
    first.popup.close()
    await nextTick()

    expect(first.popup.isOpen.value).toBe(false)
    expect(localStorage.getItem('newsletter_popup_closed')).toBe('true')
    first.wrapper.unmount()

    const second = await mountPopup()
    await vi.advanceTimersByTimeAsync(8000)

    expect(second.popup.isOpen.value).toBe(false)
    second.wrapper.unmount()
  })
})
