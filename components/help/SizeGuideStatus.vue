<script setup lang="ts">
defineProps<{ loading?: boolean, error?: boolean }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="border border-neutral-200 bg-neutral-50 px-6 py-10 text-center" :aria-busy="loading">
    <p role="status" aria-live="polite" class="text-sm leading-6 text-neutral-600">
      {{ $t(loading ? 'commerce.sizing.loading' : error ? 'commerce.sizing.loadError' : 'commerce.sizing.empty') }}
    </p>
    <div v-if="loading" class="mt-6 space-y-3 motion-safe:animate-pulse" aria-hidden="true">
      <div v-for="row in 3" :key="row" class="h-8 bg-neutral-200" />
    </div>
    <UButton v-else class="mt-5" color="neutral" variant="outline" @click="$emit('retry')">{{ $t('commerce.sizing.retry') }}</UButton>
  </div>
</template>
