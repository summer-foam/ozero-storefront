// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CollectionHeader from '~~/components/collection/CollectionHeader.vue'

describe('CollectionHeader', () => {
  it('omits the product total when the catalog cannot provide an exact count', () => {
    const wrapper = mount(CollectionHeader, {
      props: {
        title: 'Best Sellers',
        description: 'Customer favorites.',
        breadcrumb: [{ label: 'Home', to: '/' }, { label: 'Best Sellers' }],
      },
      global: { stubs: { Breadcrumb: true } },
    })

    expect(wrapper.text()).toContain('Best Sellers')
    expect(wrapper.text()).not.toContain('products')
  })
})
