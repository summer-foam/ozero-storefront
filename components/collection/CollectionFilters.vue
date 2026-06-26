<template>
  <div class="space-y-8" :class="{ 'pointer-events-none opacity-50': disabled }">
    <!-- Price range -->
    <section>
      <h3 class="text-xs font-semibold uppercase tracking-[0.1em] text-neutral-900">Price</h3>
      <div class="mt-3 flex items-center gap-2">
        <UInput v-model.number="localMin" type="number" :min="0" :max="maxPrice" placeholder="Min" class="w-24" />
        <span class="text-neutral-400">—</span>
        <UInput v-model.number="localMax" type="number" :min="0" :max="maxPrice" placeholder="Max" class="w-24" />
      </div>
      <UButton class="mt-3" size="xs" variant="soft" color="neutral" label="Apply" @click="applyPrice" />
    </section>

    <!-- Spec / colour facets -->
    <section v-for="facet in facets" :key="facet.id">
      <h3 class="text-xs font-semibold uppercase tracking-[0.1em] text-neutral-900">{{ facet.name }}</h3>
      <ul class="mt-3 space-y-2">
        <li v-for="val in facet.values" :key="val.id">
          <label :for="`filter-${facet.id}-${val.id}`" class="flex cursor-pointer items-center gap-2 text-sm text-neutral-700">
            <input
              :id="`filter-${facet.id}-${val.id}`"
              type="checkbox"
              class="size-4 accent-neutral-900"
              :checked="isChecked(facet.id, val.id)"
              @change="toggleSpec(facet.id, val.id)"
            >
            <span
              v-if="val.type === 1"
              class="inline-block size-4 rounded-full border border-neutral-200"
              :style="{ backgroundColor: val.swatch }"
            />
            <span>{{ val.label }}</span>
          </label>
        </li>
      </ul>
    </section>

    <UButton v-if="hasActive" variant="link" color="neutral" class="px-0" label="Clear all" @click="clearAll" />
  </div>
</template>

<script setup lang="ts">
import type { FilterFacet } from '~~/types/spec'
import type { CollectionFilters } from '~~/types/collection'

const props = defineProps<{
  facets: FilterFacet[]
  maxPrice: number
  filters: CollectionFilters
  disabled?: boolean
}>()

const emit = defineEmits<{ update: [Partial<CollectionFilters>] }>()

const localMin = ref<number | undefined>(props.filters.minPrice)
const localMax = ref<number | undefined>(props.filters.maxPrice)

// Keep the inputs in sync when filters change externally (e.g. Clear all / back button).
watch(() => [props.filters.minPrice, props.filters.maxPrice], ([min, max]) => {
  localMin.value = min
  localMax.value = max
})

const hasActive = computed(() =>
  props.filters.minPrice != null
  || props.filters.maxPrice != null
  || Object.values(props.filters.specs).some(v => v.length),
)

function isChecked(specId: string, valueId: string): boolean {
  return props.filters.specs[specId]?.includes(valueId) ?? false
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

function clearAll() {
  localMin.value = undefined
  localMax.value = undefined
  emit('update', { minPrice: undefined, maxPrice: undefined, specs: {} })
}
</script>
