<template>
  <div class="mt-12 flex flex-col items-center gap-3">
    <p class="text-xs uppercase tracking-[0.1em] text-neutral-400">
      {{ $t('commerce.collection.showing') }} {{ shown }}<template v-if="total != null"> {{ $t('commerce.collection.of') }} {{ total }}</template>
    </p>
    <p v-if="error" role="alert" class="max-w-md text-center text-sm text-red-700">
      {{ error }}
    </p>
    <UButton
      v-if="hasMore"
      :loading="loading"
      variant="outline"
      color="neutral"
      size="lg"
      class="w-64 max-w-full justify-center"
      :label="error ? 'TRY AGAIN' : 'VIEW MORE PRODUCTS'"
      @click="emit('load')"
    />
  </div>
</template>

<script setup lang="ts">
defineProps<{ shown: number; total?: number; hasMore: boolean; loading?: boolean; error?: string | null }>()
const emit = defineEmits<{ load: [] }>()
</script>
