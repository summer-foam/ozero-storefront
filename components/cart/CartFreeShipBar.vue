<template>
  <section class="border border-neutral-200 p-5">
    <div class="flex items-center justify-between gap-4">
      <p class="text-sm font-medium text-neutral-950">
        {{ progressLabel }}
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
const { t } = useI18n()

const props = defineProps<{
  amountToFreeShip: number
  progress: number
  currency: string
  countryCode?: string
}>()

const progressLabel = computed(() => {
  const destination = props.countryCode ? 'Scoped' : ''
  if (props.amountToFreeShip > 0) {
    return t(`commerce.cart.freeShippingProgress.remaining${destination}`, {
      amount: format(props.amountToFreeShip, props.currency),
      country: props.countryCode,
    })
  }
  return t(`commerce.cart.freeShippingProgress.unlocked${destination}`, { country: props.countryCode })
})
</script>
