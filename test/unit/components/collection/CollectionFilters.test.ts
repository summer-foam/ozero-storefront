// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CollectionFilters from '~~/components/collection/CollectionFilters.vue'
import type { CollectionFilters as Filters } from '~~/types/collection'
import type { FilterFacet } from '~~/types/spec'

const filters: Filters = {
  sort: 'featured',
  page: 1,
  specs: {},
}

const facets: FilterFacet[] = [
  {
    id: 'size',
    name: 'Size',
    values: [
      { id: 's', label: 'S' },
      { id: 'm', label: 'M' },
    ],
  },
]

function mountFilters(showSort = false) {
  return mount(CollectionFilters, {
    props: {
      facets,
      maxPrice: 200,
      filters,
      showSort,
    },
    global: {
      stubs: {
        Icon: {
          props: ['name'],
          template: '<i :data-icon="name" />',
        },
        UButton: {
          props: ['label'],
          template: '<button type="button">{{ label }}</button>',
        },
        UInput: {
          props: ['modelValue'],
          emits: ['update:modelValue'],
          template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
        },
        USelect: {
          template: '<select />',
        },
        UCheckbox: {
          props: ['modelValue', 'label'],
          emits: ['update:modelValue'],
          template: '<label><input type="checkbox" :checked="modelValue" @change="$emit(\'update:modelValue\', $event.target.checked)" />{{ label }}</label>',
        },
      },
    },
  })
}

describe('CollectionFilters', () => {
  it('labels the mobile sort selector', () => {
    const wrapper = mountFilters(true)

    expect(wrapper.get('select').attributes('aria-label')).toBe('Sort products')
  })

  it('renders animated collapsible bodies and animated section icons', async () => {
    const wrapper = mountFilters()
    const priceButton = wrapper.get('button[aria-expanded="false"]')

    expect(wrapper.find('[data-testid="filter-collapse-price"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="filter-icon-price"]').attributes('data-state')).toBe('closed')

    await priceButton.trigger('click')

    expect(priceButton.attributes('aria-expanded')).toBe('true')
    expect(wrapper.find('[data-testid="filter-collapse-price"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="filter-collapse-content-price"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="filter-icon-price"]').attributes('data-state')).toBe('open')

    const sizeButton = wrapper.findAll('button').find(button => button.text() === 'Size')
    expect(sizeButton).toBeTruthy()

    await sizeButton!.trigger('click')

    expect(sizeButton!.attributes('aria-expanded')).toBe('true')
    expect(wrapper.find('[data-testid="filter-collapse-size"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="filter-collapse-content-size"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="filter-icon-size"]').attributes('data-state')).toBe('open')
  })

  it('emits an in-stock-only update from the availability filter', async () => {
    const wrapper = mountFilters()
    const availabilityButton = wrapper.findAll('button').find(button => button.text() === 'Availability')

    expect(availabilityButton).toBeTruthy()
    await availabilityButton!.trigger('click')
    await wrapper.get('input[type="checkbox"]').setValue(true)

    expect(wrapper.emitted('update')).toContainEqual([{ inStockOnly: true }])
  })
})
