// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

describe('CollectionIndexGrid', () => {
  it('renders parent category cards with nested category links', async () => {
    const { default: CollectionIndexGrid } = await import('~~/components/collection/CollectionIndexGrid.vue')
    const wrapper = mount(CollectionIndexGrid, {
      props: {
        categories: [{
          id: '1',
          slug: 'gloves',
          title: 'Gloves',
          image: '/gloves.jpg',
          productCount: 12,
          children: [{ id: '2', slug: 'winter', title: 'Winter Gloves', productCount: 8 }],
        }],
      },
      global: {
        stubs: {
          NuxtImg: { props: ['src', 'alt'], template: '<img :src="src" :alt="alt" />' },
          NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
          NuxtLinkLocale: { props: ['to'], template: '<a :href="to"><slot /></a>' },
        },
      },
    })

    expect(wrapper.get('a[href="/collections/gloves"]').text()).toContain('Gloves')
    expect(wrapper.get('a[href="/collections/winter"]').text()).toContain('Winter Gloves')
    expect(wrapper.text()).toContain('12 products')
  })
})
