<template>
  <article
    class="relative grid border-b border-neutral-200"
    :class="compact ? 'grid-cols-[56px_minmax(0,1fr)] gap-4 py-5' : 'grid-cols-[64px_minmax(0,1fr)] gap-5 py-6 sm:grid-cols-[72px_minmax(0,1fr)]'"
  >
    <NuxtImg
      v-if="item.image"
      :src="item.image"
      :alt="item.title"
      class="aspect-square w-full bg-neutral-100 object-cover"
      :class="compact ? 'size-14' : 'size-16 sm:size-[72px]'"
    />
    <div
      v-else
      class="aspect-square w-full bg-neutral-100"
      :class="compact ? 'size-14' : 'size-16 sm:size-[72px]'"
    />

    <div class="min-w-0 pr-8">
      <div class="min-w-0">
        <h2 class="truncate text-sm font-semibold leading-5 text-neutral-950">{{ item.title }}</h2>
        <div class="mt-0.5 space-y-0.5 text-xs leading-5 text-neutral-500">
          <p v-for="spec in specLines" :key="spec">{{ spec }}</p>
        </div>
      </div>

      <div class="mt-0.5 flex items-end justify-between gap-4">
        <label class="flex items-center gap-1.5 text-xs text-neutral-500">
          <span>Qty:</span>
          <select
            class="h-6 w-14 border border-neutral-300 bg-white px-2 text-sm text-neutral-950"
            aria-label="Quantity"
            :value="item.quantity"
            @change="emit('updateQuantity', item.skuId, Number(($event.target as HTMLSelectElement).value))"
          >
            <option v-for="n in maxQty" :key="n" :value="n">{{ n }}</option>
          </select>
        </label>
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
    </div>

    <button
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
}>()
const emit = defineEmits<{
  updateQuantity: [skuId: string, quantity: number]
  remove: [skuId: string]
}>()

const maxQty = computed(() => props.item.maxQuantity ?? 10)
const subtotal = computed(() => props.item.price * props.item.quantity)
const originalSubtotal = computed(() =>
  props.item.originalPrice && props.item.originalPrice > props.item.price
    ? props.item.originalPrice * props.item.quantity
    : null,
)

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
</script>
