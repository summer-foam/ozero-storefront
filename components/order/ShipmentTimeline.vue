<template>
  <section class="mt-4 min-w-0 border-t border-neutral-200 pt-4" data-test="shipment-timeline" :aria-label="$t('commerce.tracking.title')">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h4 class="font-medium">{{ $t('commerce.tracking.title') }}</h4>
      <span v-if="timeline.status !== 'Unknown'" class="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium">{{ $t(`commerce.tracking.status.${timeline.status}`) }}</span>
    </div>
    <p v-if="timeline.state !== 'ready'" role="status" class="mt-3 text-sm leading-6 text-neutral-600">{{ $t(`commerce.tracking.${timeline.state}`) }}</p>
    <template v-if="timeline.events.length">
      <p class="mt-2 text-xs text-neutral-500">{{ $t('commerce.tracking.timezone') }}</p>
      <ol class="mt-5 ml-1 border-l border-neutral-200">
        <li v-for="(event, index) in timeline.events" :key="index" class="relative pb-6 pl-5 last:pb-0">
          <span aria-hidden="true" class="absolute top-1 -left-1.5 h-2.5 w-2.5 rounded-full" :class="index === 0 ? 'bg-neutral-900' : 'bg-neutral-300'" />
          <p class="text-sm font-medium leading-6 break-words">{{ event.translation?.language === locale ? event.translation.description : event.description }}</p>
          <p v-if="event.location" class="mt-1 text-sm text-neutral-600 break-words">{{ event.location }}</p>
          <div class="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-neutral-500">
            <time v-if="event.occurredAt" :datetime="event.occurredAt">{{ formatDate(event.occurredAt) }}</time>
            <span v-else>{{ event.rawTime || $t('commerce.tracking.timeUnknown') }}</span>
            <span v-if="event.carrier">{{ event.carrier }}</span>
          </div>
        </li>
      </ol>
    </template>
    <p v-if="timeline.updatedAt" class="mt-4 text-xs text-neutral-500">{{ $t('commerce.tracking.updated', { date: formatDate(timeline.updatedAt) }) }}</p>
  </section>
</template>

<script setup lang="ts">
import type { ShipmentTimeline } from '~~/types/shipment-tracking'
defineProps<{ timeline: ShipmentTimeline }>()
const { locale } = useI18n()
function formatDate(value: string) {
  return new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(value)) + ' UTC'
}
</script>
