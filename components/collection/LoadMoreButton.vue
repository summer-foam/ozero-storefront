<template>
  <div class="mt-12 flex flex-col items-center gap-3">
    <p class="text-xs uppercase tracking-[0.1em] text-neutral-400">
      Showing {{ shown }} of {{ total }}
    </p>
    <UButton
      v-if="hasMore"
      :loading="loading"
      variant="outline"
      color="neutral"
      size="lg"
      label="VIEW MORE PRODUCTS"
      @click="emit('load')"
    />
  </div>
</template>

<script setup lang="ts">
defineProps<{ shown: number; total: number; hasMore: boolean; loading?: boolean }>()
const emit = defineEmits<{ load: [] }>()
</script>
