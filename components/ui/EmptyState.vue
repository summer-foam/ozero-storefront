<template>
  <div class="flex flex-col items-center justify-center py-16 text-center">
    <UIcon v-if="icon" :name="icon" class="mb-4 size-10 text-neutral-300" />
    <p class="text-base font-medium text-neutral-900">{{ title }}</p>
    <p v-if="description" class="mt-1 text-sm text-neutral-500">{{ description }}</p>
    <div v-if="$slots.action || $slots.default" class="mt-6">
      <slot name="action">
        <slot />
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  icon?: string
  title: string
  description?: string
}>()
</script>
