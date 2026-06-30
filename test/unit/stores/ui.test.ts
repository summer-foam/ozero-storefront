// @vitest-environment nuxt

import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useUiStore } from '../../../stores/ui'

describe('useUiStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('opens, closes, and toggles the search modal state', () => {
    const ui = useUiStore()

    expect(ui.isSearchOpen).toBe(false)

    ui.openSearch()
    expect(ui.isSearchOpen).toBe(true)

    ui.closeSearch()
    expect(ui.isSearchOpen).toBe(false)

    ui.toggleSearch()
    expect(ui.isSearchOpen).toBe(true)
  })
})
