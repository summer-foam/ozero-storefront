<template>
  <article
    class="relative grid border-b border-neutral-200"
    :class="compact ? 'grid-cols-[56px_minmax(0,1fr)] gap-4 py-5' : 'grid-cols-[112px_minmax(0,1fr)] gap-5 bg-white px-2 py-6 sm:grid-cols-[126px_minmax(0,1fr)]'"
  >
    <NuxtImg
      v-if="item.image"
      :src="item.image"
      :alt="item.title"
      class="w-full bg-neutral-100 object-cover"
      :class="compact ? 'size-14' : 'h-36 sm:h-[148px]'"
    />
    <div
      v-else
      role="img"
      :aria-label="`${item.title} — no image available`"
      class="w-full bg-neutral-100"
      :class="compact ? 'size-14' : 'h-36 sm:h-[148px]'"
    />

    <div class="min-w-0 pr-8">
      <div class="min-w-0">
        <h2
          class="font-semibold leading-5 text-neutral-950"
          :class="compact ? 'truncate text-sm' : 'text-base'"
        >
          {{ item.title }}
        </h2>
        <div
          class="space-y-0.5 leading-5 text-neutral-600"
          :class="compact ? 'mt-0.5 text-xs' : 'mt-3 text-sm'"
        >
          <p v-for="spec in specLines" :key="spec">{{ spec }}</p>
        </div>
      </div>

      <div class="flex flex-wrap items-end justify-between gap-3" :class="compact ? 'mt-2' : 'mt-4'">
        <div class="flex flex-wrap items-center gap-1.5 text-xs text-neutral-600">
          <span aria-hidden="true">{{ compact ? 'Qty:' : 'Quantity' }}</span>
          <QuantityStepper
            :model-value="item.quantity"
            :max="maxQty"
            compact
            role="group"
            :aria-label="`Quantity for ${item.title}`"
            @update:model-value="updateQuantity"
          />
        </div>
        <div class="shrink-0 text-right">
          <p
            v-if="originalSubtotal != null"
            class="text-xs text-neutral-400 line-through"
          >
            {{ format(originalSubtotal, item.currency) }}
          </p>
          <p class="text-sm font-semibold leading-5 text-neutral-950">
            {{ format(subtotal, item.currency) }}
          </p>
        </div>
      </div>

      <div
        v-if="!compact"
        class="mt-5 flex flex-col gap-3 text-xs text-neutral-700 sm:flex-row sm:items-center sm:justify-between"
      >
        <p>{{ $t('commerce.cart.freeReturns') }}</p>
        <div class="flex flex-wrap gap-3 text-sm text-neutral-950">
          <button type="button" class="underline underline-offset-4 disabled:cursor-not-allowed disabled:opacity-50" :disabled="saveDisabled" :aria-label="`Save ${item.title} for later`" @click="emit('save', item.skuId)">
            {{ $t('copy.saveForLater_yghz9l') }}
          </button>
          <span class="text-neutral-300" aria-hidden="true">|</span>
          <button type="button" class="underline underline-offset-4" :aria-label="`Edit ${item.title}`" @click="emit('edit', item.skuId)">
            {{ $t('commerce.checkout.edit') }}
          </button>
          <span class="text-neutral-300" aria-hidden="true">|</span>
          <button type="button" class="underline underline-offset-4" :aria-label="`Remove ${item.title}`" @click="emit('remove', item.skuId)">
            {{ $t('copy.remove_9c35st') }}
          </button>
        </div>
      </div>
    </div>

    <button
      v-if="compact"
      type="button"
      :aria-label="`Remove ${item.title}`"
      class="absolute right-0 top-5 text-neutral-500 transition-colors hover:text-neutral-950"
      @click="emit('remove', item.skuId)"
    >
      <UIcon name="i-lucide-x" class="size-4" />
    </button>
  </article>
</template>

<script setup lang="ts">
import type { CartItem } from '~~/types/cart'

const { format } = useCurrency()

const props = defineProps<{
  item: CartItem
  compact?: boolean
  saveDisabled?: boolean
}>()
const emit = defineEmits<{
  updateQuantity: [skuId: string, quantity: number]
  remove: [skuId: string]
  save: [skuId: string]
  edit: [skuId: string]
}>()

const maxQty = computed(() => props.item.maxQuantity ?? 10)
const subtotal = computed(() => props.item.lineTotal ?? props.item.price * props.item.quantity)
const originalSubtotal = computed(() => {
  const candidates = [
    props.item.lineSubtotal,
    props.item.originalPrice != null ? props.item.originalPrice * props.item.quantity : undefined,
  ].filter((amount): amount is number => amount != null && amount > subtotal.value)

  return candidates.length ? Math.max(...candidates) : null
})

const specLines = computed(() => {
  const lines: string[] = []
  if (props.item.color) lines.push(`Color: ${props.item.color}`)
  if (props.item.size) lines.push(`Size: ${props.item.size}`)
  if (lines.length) return lines

  return cleanVariantSpecs(props.item.variant)
})

function cleanVariantSpecs(variant: string): string[] {
  const value = variant.trim()
  if (!value) return []

  const parts = /[/|;,]|\r?\n/.test(value)
    ? value.split(/\s*(?:\/|[|;,]|\r?\n)\s*/)
    : [value]

  return parts
    .map(part => part.trim())
    .filter(part => part && !isMaterialSpec(part))
    .map((part, index) => labelLegacySpec(part, index))
}

function isMaterialSpec(value: string): boolean {
  return /material|treatment|材质/i.test(value)
}

function labelLegacySpec(value: string, index: number): string {
  if (/^(color|size)\s*:/i.test(value)) return value
  if (index === 0) return `Color: ${value}`
  if (index === 1) return `Size: ${value}`
  return value
}

function updateQuantity(value: string | number) {
  emit('updateQuantity', props.item.skuId, Number(value))
}
</script>
