<template>
  <div class="space-y-0" :class="{ 'pointer-events-none opacity-50': disabled }">
    <!-- Sort By (mobile drawer only) -->
    <section v-if="showSort" class="border-b border-neutral-200 py-4">
      <h3 class="text-xs font-semibold uppercase tracking-[0.1em] text-neutral-900">{{ $t('commerce.collection.sortByTitle') }}</h3>
      <USelect
        :model-value="currentSort"
        :items="sortItems"
        value-key="value"
        :aria-label="$t('commerce.collection.sortProducts')"
        class="mt-3 w-full"
        @update:model-value="emit('update:sort', $event as SortKey)"
      />
    </section>

    <!-- Price -->
    <section class="border-b border-neutral-200">
      <button
        type="button"
        class="flex w-full items-center justify-between py-4 text-left text-sm font-medium text-neutral-900"
        :aria-expanded="isSectionOpen('price')"
        @click="toggleSection('price')"
      >
        <span>{{ $t('commerce.collection.price') }}</span>
        <span
          class="relative flex size-5 items-center justify-center text-neutral-700"
          data-testid="filter-icon-price"
          :data-state="isSectionOpen('price') ? 'open' : 'closed'"
        >
          <Transition name="filter-icon" mode="out-in">
            <Icon
              :key="isSectionOpen('price') ? 'price-open' : 'price-closed'"
              :name="isSectionOpen('price') ? 'i-lucide-minus' : 'i-lucide-plus'"
              class="absolute size-5"
            />
          </Transition>
        </span>
      </button>
      <Transition :css="false" @enter="onCollapseEnter" @after-enter="onCollapseAfterEnter" @leave="onCollapseLeave">
        <div v-if="isSectionOpen('price')" class="filter-collapse" data-testid="filter-collapse-price">
          <div class="filter-collapse__content pb-5" data-testid="filter-collapse-content-price">
            <div class="flex items-center gap-2">
              <UInput v-model.number="localMin" type="number" :min="0" :max="maxPrice" :placeholder="$t('copy.min_cx9lh3')" class="w-24" :ui="{ base: 'ring-neutral-400' }" />
              <span class="text-neutral-400">—</span>
              <UInput v-model.number="localMax" type="number" :min="0" :max="maxPrice" :placeholder="$t('copy.max_gtvgs9')" class="w-24" :ui="{ base: 'ring-neutral-400' }" />
            </div>
            <UButton class="mt-3" size="xs" variant="soft" color="neutral" :label="$t('commerce.collection.apply')" @click="applyPrice" />
          </div>
        </div>
      </Transition>
    </section>

    <!-- Availability -->
    <section class="border-b border-neutral-200">
      <button
        type="button"
        class="flex w-full items-center justify-between py-4 text-left text-sm font-medium text-neutral-900"
        :aria-expanded="isSectionOpen('availability')"
        @click="toggleSection('availability')"
      >
        <span>{{ $t('commerce.collection.availability') }}</span>
        <span
          class="relative flex size-5 items-center justify-center text-neutral-700"
          data-testid="filter-icon-availability"
          :data-state="isSectionOpen('availability') ? 'open' : 'closed'"
        >
          <Transition name="filter-icon" mode="out-in">
            <Icon
              :key="isSectionOpen('availability') ? 'availability-open' : 'availability-closed'"
              :name="isSectionOpen('availability') ? 'i-lucide-minus' : 'i-lucide-plus'"
              class="absolute size-5"
            />
          </Transition>
        </span>
      </button>
      <Transition :css="false" @enter="onCollapseEnter" @after-enter="onCollapseAfterEnter" @leave="onCollapseLeave">
        <div v-if="isSectionOpen('availability')" class="filter-collapse" data-testid="filter-collapse-availability">
          <div class="filter-collapse__content pb-5" data-testid="filter-collapse-content-availability">
            <UCheckbox
              :model-value="filters.inStockOnly ?? false"
              :label="$t('commerce.collection.inStockOnly')"
              @update:model-value="toggleInStockOnly"
            />
          </div>
        </div>
      </Transition>
    </section>

    <!-- Spec / colour facets -->
    <section v-for="facet in facets" :key="facet.id" class="border-b border-neutral-200">
      <button
        type="button"
        class="flex w-full items-center justify-between py-4 text-left text-sm font-medium text-neutral-900"
        :aria-expanded="isSectionOpen(facet.id)"
        @click="toggleSection(facet.id)"
      >
        <span>{{ facet.name }}</span>
        <span
          class="relative flex size-5 items-center justify-center text-neutral-700"
          :data-testid="`filter-icon-${facet.id}`"
          :data-state="isSectionOpen(facet.id) ? 'open' : 'closed'"
        >
          <Transition name="filter-icon" mode="out-in">
            <Icon
              :key="isSectionOpen(facet.id) ? `${facet.id}-open` : `${facet.id}-closed`"
              :name="isSectionOpen(facet.id) ? 'i-lucide-minus' : 'i-lucide-plus'"
              class="absolute size-5"
            />
          </Transition>
        </span>
      </button>

      <Transition :css="false" @enter="onCollapseEnter" @after-enter="onCollapseAfterEnter" @leave="onCollapseLeave">
        <div v-if="isSectionOpen(facet.id)" class="filter-collapse" :data-testid="`filter-collapse-${facet.id}`">
          <div class="filter-collapse__content pb-5" :data-testid="`filter-collapse-content-${facet.id}`">
            <div class="flex flex-wrap items-center" :class="facet.values.some(hasSwatch) ? 'gap-3 p-1' : 'gap-2'">
              <template v-for="val in facet.values" :key="val.id">
                <button
                  v-if="hasSwatch(val)"
                  :id="inputId(facet.id, val.id)"
                  type="button"
                  :title="val.label"
                  :aria-label="val.label"
                  :aria-pressed="isChecked(facet.id, val.id)"
                  class="relative size-8 rounded-full border border-neutral-300 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
                  :class="isChecked(facet.id, val.id) ? 'ring-2 ring-neutral-900 ring-offset-2' : ''"
                  :style="swatchStyle(val)"
                  @click="toggleSpec(facet.id, val.id)"
                >
                  <Icon
                    v-if="isChecked(facet.id, val.id)"
                    name="i-lucide-check"
                    aria-hidden="true"
                    class="absolute inset-0 m-auto size-4"
                    :class="isLightSwatch(val) ? 'text-neutral-900' : 'text-white drop-shadow-sm'"
                  />
                </button>
                <button
                  v-else
                  :id="inputId(facet.id, val.id)"
                  type="button"
                  :aria-pressed="isChecked(facet.id, val.id)"
                  class="min-w-12 rounded-md border px-3 py-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-1"
                  :class="isChecked(facet.id, val.id)
                    ? 'border-neutral-900 bg-neutral-900 text-white'
                    : 'border-neutral-300 text-neutral-900 hover:border-neutral-900'"
                  @click="toggleSpec(facet.id, val.id)"
                >
                  {{ val.label }}
                </button>
              </template>
            </div>
          </div>
        </div>
      </Transition>
    </section>
    <UButton v-if="hasActive" variant="link" color="neutral" class="mt-4 px-0" :label="$t('commerce.collection.clearAll')" @click="clearAll" />
  </div>
</template>

<script setup lang="ts">
import type { FilterFacet, FilterFacetValue } from '~~/types/spec'
import type { CollectionFilters, SortKey } from '~~/types/collection'
import { SORT_OPTIONS } from '~~/utils/collection-filters'

const props = withDefaults(defineProps<{
  facets: FilterFacet[]
  maxPrice: number
  filters: CollectionFilters
  disabled?: boolean
  showSort?: boolean
  sort?: SortKey
  idPrefix?: string
}>(), {
  showSort: false,
  sort: 'best-selling',
  idPrefix: 'collection-filters',
})

const emit = defineEmits<{
  update: [Partial<CollectionFilters>]
  'update:sort': [SortKey]
}>()

const localMin = ref<number | undefined>(props.filters.minPrice)
const localMax = ref<number | undefined>(props.filters.maxPrice)
const openSectionIds = ref([
  ...Object.keys(props.filters.specs).filter(id => props.filters.specs[id]?.length),
  ...(props.filters.minPrice != null || props.filters.maxPrice != null ? ['price'] : []),
  ...(props.filters.inStockOnly ? ['availability'] : []),
])

const sortItems = SORT_OPTIONS.map(o => ({ label: o.label, value: o.key }))
const currentSort = computed(() => props.sort ?? props.filters.sort)

// Keep the inputs in sync when filters change externally (e.g. Clear all / back button).
watch(() => [props.filters.minPrice, props.filters.maxPrice], ([min, max]) => {
  localMin.value = min
  localMax.value = max
})

const hasActive = computed(() =>
  props.filters.minPrice != null
  || props.filters.maxPrice != null
  || props.filters.inStockOnly
  || Object.values(props.filters.specs).some(v => v.length),
)

function isChecked(specId: string, valueId: string): boolean {
  return props.filters.specs[specId]?.includes(valueId) ?? false
}

function inputId(specId: string, valueId: string): string {
  return `${props.idPrefix}-filter-${specId}-${encodeURIComponent(valueId)}`
}

function isSectionOpen(id: string): boolean {
  return openSectionIds.value.includes(id)
}

function toggleSection(id: string) {
  openSectionIds.value = isSectionOpen(id)
    ? openSectionIds.value.filter(openId => openId !== id)
    : [...openSectionIds.value, id]
}

const COLLAPSE_DURATION = 300

function prefersReducedMotion(): boolean {
  return import.meta.client && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// JS-driven height transition. Animating the element's own height (not the grid
// track) lets us measure scrollHeight once and run a single compositor-adjacent
// property, avoiding the per-frame grid reflow that caused the jank.
function onCollapseEnter(el: Element, done: () => void) {
  const node = el as HTMLElement
  if (prefersReducedMotion()) {
    done()
    return
  }
  node.style.overflow = 'hidden'
  node.style.height = '0'
  node.style.opacity = '0'
  // Force reflow so the start state is committed before transitioning.
  void node.offsetHeight
  node.style.transition = `height ${COLLAPSE_DURATION}ms ease, opacity ${COLLAPSE_DURATION}ms ease`
  node.style.height = `${node.scrollHeight}px`
  node.style.opacity = '1'
  node.addEventListener('transitionend', function handler(e) {
    if (e.propertyName !== 'height') return
    node.removeEventListener('transitionend', handler)
    done()
  })
}

// Drop inline sizing once open so the body can reflow with its content
// (e.g. swatches wrapping) without being pinned to the measured height.
function onCollapseAfterEnter(el: Element) {
  const node = el as HTMLElement
  node.style.height = ''
  node.style.overflow = ''
  node.style.transition = ''
  node.style.opacity = ''
}

function onCollapseLeave(el: Element, done: () => void) {
  const node = el as HTMLElement
  if (prefersReducedMotion()) {
    done()
    return
  }
  node.style.overflow = 'hidden'
  node.style.height = `${node.scrollHeight}px`
  node.style.opacity = '1'
  void node.offsetHeight
  node.style.transition = `height ${COLLAPSE_DURATION}ms ease, opacity ${COLLAPSE_DURATION}ms ease`
  node.style.height = '0'
  node.style.opacity = '0'
  node.addEventListener('transitionend', function handler(e) {
    if (e.propertyName !== 'height') return
    node.removeEventListener('transitionend', handler)
    done()
  })
}

function hasSwatch(value: FilterFacetValue): boolean {
  return (value.type === 0 || value.type === 1) && !!value.swatch
}

function swatchStyle(val: FilterFacetValue): Record<string, string> {
  if (val.type === 1 && val.swatch) return { backgroundColor: val.swatch }
  if (val.type === 0 && val.swatch) return { backgroundImage: `url(${val.swatch})`, backgroundSize: 'cover', backgroundPosition: 'center' }
  return {}
}

// Decide check-mark contrast for light hex swatches (white/very pale fills).
function isLightSwatch(val: FilterFacetValue): boolean {
  if (val.type !== 1 || !val.swatch) return false
  if (val.swatch === 'transparent') return true
  let hex = val.swatch.replace('#', '')
  if (hex.length === 3) hex = [...hex].map(character => character.repeat(2)).join('')
  if (hex.length < 6) return false
  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  // Perceived luminance (ITU-R BT.601) — high values read as "light".
  return (0.299 * r + 0.587 * g + 0.114 * b) > 186
}

function toggleSpec(specId: string, valueId: string) {
  const current = props.filters.specs[specId] ?? []
  const nextValues = current.includes(valueId)
    ? current.filter(id => id !== valueId)
    : [...current, valueId]
  const specs = nextValues.length
    ? { ...props.filters.specs, [specId]: nextValues }
    : Object.fromEntries(Object.entries(props.filters.specs).filter(([k]) => k !== specId))
  emit('update', { specs })
}

function applyPrice() {
  const min = Number.isFinite(localMin.value as number) ? Number(localMin.value) : undefined
  const max = Number.isFinite(localMax.value as number) ? Number(localMax.value) : undefined
  emit('update', { minPrice: min, maxPrice: max })
}

function toggleInStockOnly(value: boolean | 'indeterminate') {
  emit('update', { inStockOnly: value === true ? true : undefined })
}

function clearAll() {
  localMin.value = undefined
  localMax.value = undefined
  emit('update', { minPrice: undefined, maxPrice: undefined, inStockOnly: undefined, specs: {} })
}
</script>

<style scoped>
.filter-icon-enter-active,
.filter-icon-leave-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.filter-icon-enter-from {
  opacity: 0;
  transform: rotate(-90deg) scale(0.85);
}

.filter-icon-enter-to,
.filter-icon-leave-from {
  opacity: 1;
  transform: rotate(0deg) scale(1);
}

.filter-icon-leave-to {
  opacity: 0;
  transform: rotate(90deg) scale(0.85);
}

@media (prefers-reduced-motion: reduce) {
  .filter-icon-enter-active,
  .filter-icon-leave-active {
    transition-duration: 1ms;
  }
}
</style>
