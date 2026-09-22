// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { mount } from '@vue/test-utils'
import { defineComponent, nextTick, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SearchModal from '~~/components/search/SearchModal.vue'

const ui = reactive({
  isSearchOpen: true,
  closeSearch: vi.fn(),
})
const loadDiscovery = vi.hoisted(() => vi.fn())

mockNuxtImport('useUiStore', () => () => ui)
mockNuxtImport('useSearchDiscovery', () => () => ({
  data: ref({ words: [], products: [] }),
  pending: ref(false),
  error: ref(''),
  load: loadDiscovery,
  refresh: vi.fn(),
}))

describe('SearchModal', () => {
  beforeEach(() => {
    ui.closeSearch.mockClear()
    loadDiscovery.mockClear()
  })

  it('loads discovery data when lazily mounted into an already-open search state', () => {
    mount(SearchModal, {
      global: {
        stubs: {
          USlideover: true,
          UInput: true,
          UButton: true,
          SearchDiscovery: true,
        },
      },
    })

    expect(loadDiscovery).toHaveBeenCalledOnce()
  })

  it('renders the search surface as a right-side drawer', () => {
    const SearchSlideoverStub = defineComponent({
      name: 'USlideover',
      props: ['open', 'side'],
      template: `
        <aside v-if="open" data-search-drawer="true" :data-side="side">
          <slot name="header" />
          <slot name="body" />
          <slot name="footer" />
          <slot name="content" />
        </aside>
      `,
    })

    const wrapper = mount(SearchModal, {
      global: {
        stubs: {
          UModal: {
            props: ['open'],
            template: '<div v-if="open" data-search-modal="true"><slot name="content" /></div>',
          },
          USlideover: SearchSlideoverStub,
          UInput: true,
          UButton: true,
          SearchDiscovery: true,
        },
      },
    })

    expect(wrapper.get('[data-search-drawer="true"]').attributes('data-side')).toBe('right')
    expect(wrapper.find('[data-search-modal="true"]').exists()).toBe(false)
  })

  it('closes the drawer when a recommended product is followed', async () => {
    const wrapper = mount(SearchModal, {
      global: {
        stubs: {
          USlideover: {
            props: ['open'],
            template: '<aside v-if="open"><slot name="content" /></aside>',
          },
          UInput: true,
          UButton: true,
          SearchDiscovery: {
            emits: ['navigate'],
            template: '<button type="button" data-recommended-product="true" @click="$emit(\'navigate\')">Trail Gloves</button>',
          },
        },
      },
    })

    await wrapper.get('[data-recommended-product="true"]').trigger('click')

    expect(ui.closeSearch).toHaveBeenCalledOnce()
  })

  it('moves opening focus to the close button without focusing the search input', async () => {
    const SearchSlideoverStub = defineComponent({
      name: 'USlideover',
      props: ['open', 'content'],
      template: '<aside v-if="open"><slot name="content" /></aside>',
    })
    const outsideButton = document.createElement('button')
    document.body.append(outsideButton)
    outsideButton.focus()
    const wrapper = mount(SearchModal, {
      attachTo: document.body,
      global: {
        stubs: {
          USlideover: SearchSlideoverStub,
          UInput: {
            props: ['ariaLabel'],
            template: '<input data-search-input="true" :aria-label="ariaLabel">',
          },
          UButton: {
            template: '<button v-bind="$attrs"><slot /></button>',
          },
          SearchDiscovery: true,
        },
      },
    })
    const preventDefault = vi.fn()
    const content = wrapper.getComponent(SearchSlideoverStub).props('content')

    expect(content).toEqual(expect.objectContaining({ onOpenAutoFocus: expect.any(Function) }))
    content.onOpenAutoFocus({ preventDefault })
    await nextTick()

    expect(preventDefault).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(wrapper.get('button[aria-label="Close search"]').element)
    expect(document.activeElement).not.toBe(wrapper.get('[data-search-input="true"]').element)

    const preventCloseDefault = vi.fn()
    expect(content.onCloseAutoFocus).toEqual(expect.any(Function))
    content.onCloseAutoFocus({ preventDefault: preventCloseDefault })
    await nextTick()
    expect(preventCloseDefault).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(outsideButton)

    wrapper.unmount()
    outsideButton.remove()
  })

  it('gives the drawer search input an accessible name', () => {
    const wrapper = mount(SearchModal, {
      global: {
        stubs: {
          USlideover: {
            props: ['open'],
            template: '<aside v-if="open"><slot name="content" /></aside>',
          },
          UInput: {
            props: ['ariaLabel'],
            template: '<input data-search-input="true" :aria-label="ariaLabel">',
          },
          UButton: true,
          SearchDiscovery: true,
        },
      },
    })

    expect(wrapper.get('[data-search-input="true"]').attributes('aria-label')).toBe('Search products')
  })

  it('describes the currently supported product search scope', () => {
    const SearchSlideoverStub = defineComponent({
      name: 'USlideover',
      props: ['open', 'description'],
      template: '<aside v-if="open" :data-description="description"><slot name="content" /></aside>',
    })
    const wrapper = mount(SearchModal, {
      global: {
        stubs: {
          USlideover: SearchSlideoverStub,
          UInput: true,
          UButton: true,
          SearchDiscovery: true,
        },
      },
    })

    expect(wrapper.getComponent(SearchSlideoverStub).props('description')).toBe('Find OZERO products.')
  })
})
