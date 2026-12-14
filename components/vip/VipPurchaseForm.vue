<script setup lang="ts">
import type { ProductDetail } from '~~/types/product'
import type { ProductPurchase } from '~~/composables/useProductPurchase'
const props = defineProps<{ product: ProductDetail, purchase: ProductPurchase }>()
const emit = defineEmits<{ submit: [], color: [value: string], size: [value: string], quantity: [value: number] }>()
const { copy, cart } = useVipCampaign()
const disabled = computed(() => props.purchase.isSubmitting || cart.checkoutPending || cart.marketBusy)
const label = computed(() => props.purchase.isSubmitting ? copy.value.adding
  : props.purchase.isNotifyMode ? copy.value.soldOut
    : props.purchase.needsColor && !props.purchase.selectedColor ? copy.value.selectColor
      : props.purchase.needsSize && !props.purchase.selectedSize ? copy.value.selectSize : copy.value.add)
function setColor(value: string) { emit('color', value) }
function setSize(value: string) { emit('size', value) }
function adjust(amount: number) { emit('quantity', props.purchase.quantity + amount) }
</script>
<template>
  <form class="vip-purchase-form" @submit.prevent="emit('submit')">
    <fieldset v-if="product.colors.length" :disabled="disabled">
      <legend>{{ copy.color }}</legend>
      <div class="vip-colors">
        <button v-for="color in product.colors" :key="color.id" type="button" class="vip-color-choice" :aria-pressed="purchase.selectedColor === color.id" @click="setColor(color.id)">
          <span aria-hidden="true" class="vip-color-chip" :style="{ background: color.swatch || '#25221f' }" />{{ color.name }}
        </button>
      </div>
    </fieldset>
    <div v-if="product.sizes.length" class="vip-size-section">
      <div class="vip-size-heading">
        <span id="vip-size-label">{{ copy.size }}</span>
        <SizeChart initial-category="men" />
      </div>
      <fieldset :disabled="disabled" aria-labelledby="vip-size-label">
        <div class="vip-size-options">
          <button v-for="size in product.sizes" :key="size.id" type="button" :aria-pressed="purchase.selectedSize === size.id" :disabled="purchase.unavailableSizes.includes(size.id)" @click="setSize(size.id)">{{ size.label }}</button>
        </div>
      </fieldset>
    </div>
    <div class="vip-quantity-row">
      <span id="vip-quantity-label">{{ copy.quantity }}</span>
      <div class="vip-quantity" role="group" aria-labelledby="vip-quantity-label">
        <button type="button" :aria-label="copy.decrease" :disabled="disabled || purchase.quantity <= 1" @click="adjust(-1)">−</button>
        <output :aria-label="copy.quantity" aria-live="polite">{{ purchase.quantity }}</output>
        <button type="button" :aria-label="copy.increase" :disabled="disabled || purchase.quantity >= purchase.maxQuantity" @click="adjust(1)">+</button>
      </div>
    </div>
    <p v-if="purchase.soldOutOnline" class="vip-purchase-message" role="status">{{ copy.soldOut }}</p>
    <p v-if="purchase.addError" class="vip-purchase-message" role="alert">{{ copy.failed }}</p>
    <button class="purchase vip-add" type="submit" :disabled="!purchase.isActionable || disabled" :aria-busy="purchase.isSubmitting"><span>{{ label }}</span><span aria-hidden="true">→</span></button>
    <p class="purchase-note">{{ copy.shipping }}</p>
  </form>
</template>
<style scoped>
.vip-size-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 5px;
  font-size: 13px;
}

.vip-size-heading :deep(button) {
  color: #46513e;
}
</style>
