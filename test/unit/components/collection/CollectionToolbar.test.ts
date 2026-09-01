// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CollectionToolbar from '~~/components/collection/CollectionToolbar.vue'

function mountToolbar() {
  return mount(CollectionToolbar, {
    props: {
      count: 12,
      sort: 'featured',
      filtersVisible: false,
    },
    global: {
      stubs: {
        UButton: {
          props: ['label'],
          template: '<button type="button">{{ label }}</button>',
        },
        USelect: {
          template: '<select />',
        },
      },
    },
  })
}

describe('CollectionToolbar', () => {
  it('labels the desktop sort selector', () => {
    const wrapper = mountToolbar()

    expect(wrapper.text()).toContain('Sort by')
    expect(wrapper.get('select').attributes('aria-label')).toBe('Sort products')
  })
})
