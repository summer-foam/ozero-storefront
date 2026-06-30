<template>
  <section class="border border-neutral-200 p-5">
    <div class="flex items-center justify-between gap-4">
      <p class="text-sm font-medium text-neutral-950">
        {{ amountToFreeShip > 0 ? `Add ${format(amountToFreeShip, currency)} for free shipping` : 'Free shipping unlocked' }}
      </p>
      <UIcon name="i-lucide-truck" class="size-5 text-neutral-500" />
    </div>
    <UProgress
      :model-value="Math.round(progress * 100)"
      class="mt-4"
      color="neutral"
    />
  </section>
</template>

<script setup lang="ts">
const { format } = useCurrency()

defineProps<{
  amountToFreeShip: number
  progress: number
  currency: string
}>()
</script>
