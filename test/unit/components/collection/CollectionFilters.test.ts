// @vitest-environment nuxt

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CollectionFilters from '~~/components/collection/CollectionFilters.vue'
import { normalizeShopifySpecMap } from '~~/services/adapters/shopify-spec.adapter'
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

function mountFilters(showSort = false, activeFilters = filters, availableFacets = facets) {
  return mount(CollectionFilters, {
    props: {
      facets: availableFacets,
      maxPrice: 200,
      filters: activeFilters,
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
    expect(wrapper.text()).toContain('In stock only')
    await wrapper.get('input[type="checkbox"]').setValue(true)

    expect(wrapper.emitted('update')).toContainEqual([{ inStockOnly: true }])
  })

  it('opens active sections on a shared link and renders mixed swatches and text with toggleable selections', async () => {
    const wrapper = mountFilters(false, {
      ...filters, minPrice: 0, inStockOnly: true, specs: normalizeShopifySpecMap({ 5: ['11'], 6: ['22'] }),
    }, [
      { id: '5', name: 'Color', values: [
        { id: 'Black', label: 'Black', swatch: '#1a1a1a', type: 1 },
        { id: 'Custom Pattern', label: 'Custom Pattern' },
        { id: 'Speckled', label: 'Speckled', swatch: '/speckled.png', type: 0 },
      ] },
      { id: '6', name: 'Size', values: [{ id: 'M', label: 'M' }] },
    ])

    for (const id of ['price', 'availability', '5', '6']) {
      expect(wrapper.get(`[data-testid="filter-icon-${id}"]`).attributes('data-state')).toBe('open')
    }
    expect(wrapper.text()).toContain('Apply')
    expect(wrapper.text()).toContain('Clear all')
    const black = wrapper.get('button[aria-label="Black"]')
    expect(black.attributes('aria-pressed')).toBe('true')
    expect(black.get('[aria-hidden="true"]').classes()).toContain('i-lucide:check')
    expect(black.element.parentElement?.classList.contains('p-1')).toBe(true)
    expect(wrapper.get('button[aria-label="Speckled"]').attributes('style')).toContain('/speckled.png')
    const pattern = wrapper.get('[id$="Custom%20Pattern"]')
    expect(pattern.text()).toBe('Custom Pattern')
    expect(pattern.attributes('style')).toBeUndefined()
    expect(wrapper.get('[id$="6-M"]').attributes('aria-pressed')).toBe('true')

    await black.trigger('click')
    expect(wrapper.emitted('update')?.at(-1)).toEqual([{ specs: { 6: ['M'] } }])
    await pattern.trigger('click')
    expect(wrapper.emitted('update')?.at(-1)).toEqual([{ specs: { 5: ['Black', 'Custom Pattern'], 6: ['M'] } }])
  })
})
