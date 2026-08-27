// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { mount } from '@vue/test-utils'
import { reactive, ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import SearchModal from '~~/components/search/SearchModal.vue'

const ui = reactive({
  isSearchOpen: true,
  closeSearch: vi.fn(),
})

mockNuxtImport('useUiStore', () => () => ui)
mockNuxtImport('useSearchDiscovery', () => () => ({
  data: ref({ words: [], products: [] }),
  pending: ref(false),
  error: ref(''),
  load: vi.fn(),
  refresh: vi.fn(),
}))

describe('SearchModal', () => {
  it('autofocuses the search input when the modal opens', () => {
    const wrapper = mount(SearchModal, {
      global: {
        stubs: {
          UModal: {
            props: ['open'],
            template: '<div v-if="open"><slot name="content" /></div>',
          },
          UInput: {
            props: ['modelValue', 'autofocus'],
            emits: ['update:modelValue'],
            template: '<input data-search-input="true" :autofocus="autofocus" />',
          },
          UButton: true,
          SearchDiscovery: true,
        },
      },
    })

    expect(wrapper.get('[data-search-input="true"]').attributes()).toHaveProperty('autofocus')
  })
})
