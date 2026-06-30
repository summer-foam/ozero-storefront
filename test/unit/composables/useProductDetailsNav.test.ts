// @vitest-environment nuxt

import { describe, expect, it, vi } from 'vitest'
import { useProductDetailsNav } from '../../../composables/useProductDetailsNav'

describe('useProductDetailsNav', () => {
  it('opens a details item and scrolls the registered anchor into view', () => {
    const nav = useProductDetailsNav()
    const anchor = {
      scrollIntoView: vi.fn(),
    } as unknown as HTMLElement

    nav.registerAnchor(anchor)
    nav.open(3)

    expect(nav.openValue).toBe('3')
    expect(anchor.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
  })

  it('still opens the details item when no anchor is registered', () => {
    const nav = useProductDetailsNav()

    nav.open(1)

    expect(nav.openValue).toBe('1')
  })
})
