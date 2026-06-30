<template>
  <UAlert
    v-if="changes.length"
    color="warning"
    variant="soft"
    icon="i-lucide-triangle-alert"
    title="Your cart was updated"
    :description="description"
  />
</template>

<script setup lang="ts">
import type { CartReconChange } from '~~/types/cart'

const props = defineProps<{ changes: CartReconChange[] }>()

const description = computed(() => props.changes.map(change => change.message).join(' '))
</script>
