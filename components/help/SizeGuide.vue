<script setup lang="ts">
import type { SizeGuideCategory, SizeGuideGroup, SizeGuideUnit } from '~~/types/size-guide'

const props = defineProps<{ compact?: boolean, groups: readonly SizeGuideGroup[], loading?: boolean, error?: boolean, initialCategory?: SizeGuideCategory }>()
defineEmits<{ retry: [] }>()
const { t } = useI18n()
const unit = ref<SizeGuideUnit>('metric')
const tab = ref('chart')
const category = ref<SizeGuideCategory>(props.initialCategory ?? 'children')
const group = computed(() => props.groups.find(item => item.id === category.value))
watch(() => props.groups, (groups) => {
  if (!groups.some(item => item.id === category.value) && groups[0]) category.value = groups[0].id
}, { immediate: true })
const tabs = computed(() => [
  { label: t('commerce.sizing.chart'), value: 'chart', slot: 'chart' },
  { label: t('commerce.sizing.howToMeasure'), value: 'measure', slot: 'measure' },
])
</script>

<template>
  <div v-if="compact" data-size-guide="compact">
    <UTabs v-model="tab" :items="tabs" variant="link" color="neutral" :ui="{ list: 'w-full', trigger: 'flex-1 justify-center py-4', content: 'pt-6', indicator: 'bg-neutral-900' }">
      <template #chart>
        <SizeGuideStatus v-if="loading || error || !groups.length" :loading="loading" :error="error" @retry="$emit('retry')" />
        <template v-else>
        <div class="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div role="group" :aria-label="$t('commerce.sizing.categoriesLabel')" class="flex flex-wrap gap-x-5 gap-y-2">
            <button
              v-for="item in groups"
              :key="item.id"
              type="button"
              :aria-pressed="category === item.id"
              class="min-h-10 border-b-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
              :class="category === item.id ? 'border-brand font-semibold text-neutral-950' : 'border-transparent text-neutral-500 hover:text-neutral-950'"
              @click="category = item.id"
            >{{ $t(`commerce.sizing.categories.${item.id}`) }}</button>
          </div>
          <SizeGuideUnits v-model="unit" />
        </div>
        <SizeGuideTable v-if="group" :group="group" :unit="unit" />
        <p class="mt-4 text-xs leading-6 text-neutral-500">{{ $t('commerce.sizing.rangeNote') }} <span v-if="unit === 'imperial'">{{ $t('commerce.sizing.roundingNote') }}</span></p>
        </template>
      </template>
      <template #measure>
        <SizeGuideMeasure />
      </template>
    </UTabs>
  </div>

  <div v-else class="grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16" data-size-guide="page">
    <aside class="lg:sticky lg:top-28 lg:self-start">
      <nav :aria-label="$t('commerce.sizing.navigation')" class="border-y border-neutral-200 py-5">
        <p class="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">{{ $t('commerce.sizing.onThisPage') }}</p>
        <ul class="mt-5 flex flex-wrap gap-x-6 gap-y-4 lg:flex-col">
          <li v-for="item in (loading || error ? [] : groups)" :key="item.id">
            <a :href="`#sizing-${item.id}`" class="text-sm text-neutral-600 transition-colors hover:text-brand">{{ $t(`commerce.sizing.categories.${item.id}`) }}</a>
          </li>
          <li><a href="#sizing-measure" class="text-sm text-neutral-600 transition-colors hover:text-brand">{{ $t('commerce.sizing.howToMeasure') }}</a></li>
        </ul>
      </nav>
    </aside>

    <div class="min-w-0">
      <SizeGuideStatus v-if="loading || error || !groups.length" :loading="loading" :error="error" @retry="$emit('retry')" />
      <template v-else>
      <div class="mb-8 flex flex-wrap items-center justify-between gap-5">
        <p class="text-sm leading-6 text-neutral-600">{{ $t('commerce.sizing.allProducts') }}</p>
        <SizeGuideUnits v-model="unit" />
      </div>
      <div class="space-y-12">
        <section v-for="(item, index) in groups" :id="`sizing-${item.id}`" :key="item.id" class="scroll-mt-28">
          <div class="mb-5 flex items-baseline gap-4">
            <span class="text-xs font-semibold tracking-wider text-brand" aria-hidden="true">0{{ index + 1 }}</span>
            <h2 class="text-2xl font-semibold tracking-tight">{{ $t(`commerce.sizing.categories.${item.id}`) }}</h2>
          </div>
          <SizeGuideTable :group="item" :unit="unit" />
        </section>
      </div>
      <p class="mt-5 text-xs leading-6 text-neutral-500">{{ $t('commerce.sizing.rangeNote') }} <span v-if="unit === 'imperial'">{{ $t('commerce.sizing.roundingNote') }}</span></p>
      </template>
      <section id="sizing-measure" class="mt-14 scroll-mt-28 border-t border-neutral-200 pt-10">
        <h2 class="mb-7 text-2xl font-semibold tracking-tight">{{ $t('commerce.sizing.howToMeasure') }}</h2>
        <SizeGuideMeasure />
      </section>
    </div>
  </div>
</template>
