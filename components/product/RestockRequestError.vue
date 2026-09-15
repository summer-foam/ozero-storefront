<template>
  <div v-if="error" role="alert" class="flex flex-wrap items-center justify-between gap-3 border border-red-200 bg-red-50 p-4">
    <p class="text-sm text-red-700">{{ error }}</p>
    <UButton color="neutral" variant="outline" size="sm" :disabled="busy" @click="$emit('retry')">
      {{ $t('commerce.restock.retry') }}
    </UButton>
  </div>
</template>

<script setup lang="ts">
defineProps<{ error: string; busy?: boolean }>()
defineEmits<{ retry: [] }>()
</script>
