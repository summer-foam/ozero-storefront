// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import LoadMoreButton from '../../../../components/collection/LoadMoreButton.vue'

describe('LoadMoreButton', () => {
  it('shows the loaded count without inventing an unknown catalog total', () => {
    const wrapper = mount(LoadMoreButton, {
      props: { shown: 12, hasMore: true },
      global: { stubs: { UButton: true } },
    })

    expect(wrapper.get('p').text()).toBe('Showing 12')
  })

  it('shows an inline error and turns the load action into a retry', async () => {
    const wrapper = mount(LoadMoreButton, {
      props: {
        shown: 12,
        total: 24,
        hasMore: true,
        error: "We couldn't load more products. Please try again.",
      },
      global: {
        stubs: {
          UButton: {
            props: ['label'],
            emits: ['click'],
            template: '<button @click="$emit(\'click\')">{{ label }}</button>',
          },
        },
      },
    })

    expect(wrapper.get('[role="alert"]').text()).toContain("We couldn't load more products")
    expect(wrapper.get('button').text()).toBe('TRY AGAIN')

    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('load')).toHaveLength(1)
  })
})
