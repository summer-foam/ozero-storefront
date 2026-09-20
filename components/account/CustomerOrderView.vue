<template>
  <article class="space-y-8" :aria-busy="busy">
    <header class="flex flex-wrap items-start justify-between gap-5 border-b border-neutral-200 pb-6">
      <div><h2 class="text-2xl font-semibold tracking-tight">{{ $t('account.portal.order') }} {{ order.number }}</h2><p class="mt-2 text-sm text-neutral-500">{{ $t('account.portal.placed') }} <time :datetime="order.createdAt">{{ date(order.createdAt) }}</time></p></div>
      <UButton color="neutral" variant="outline" :disabled="busy" @click="$emit('refresh')">{{ $t('account.portal.refresh') }}</UButton>
    </header>

    <dl class="grid grid-cols-2 gap-5 sm:grid-cols-3"><div><dt class="text-sm text-neutral-500">{{ $t('account.portal.payment') }}</dt><dd class="mt-1 font-medium">{{ status(order.paymentStatus) }}</dd></div><div><dt class="text-sm text-neutral-500">{{ $t('account.portal.shipping') }}</dt><dd class="mt-1 font-medium">{{ status(order.fulfillmentStatus) }}</dd></div><div><dt class="text-sm text-neutral-500">{{ $t('account.portal.total') }}</dt><dd class="mt-1 font-semibold tabular-nums">{{ money(order.total, order.currency) }}</dd></div></dl>

    <ul class="divide-y divide-neutral-200 border-y border-neutral-200">
      <li v-for="line in order.lines" :key="line.id" class="flex gap-4 py-5">
        <NuxtImg v-if="line.image" :src="line.image" :alt="line.title" width="80" height="96" class="h-24 w-20 shrink-0 rounded bg-neutral-100 object-cover" />
        <div class="min-w-0 flex-1"><h2 class="font-medium">{{ line.title }}</h2><p v-if="line.variantTitle" class="mt-1 text-sm text-neutral-500">{{ line.variantTitle }}</p><p class="mt-2 text-sm text-neutral-500">{{ $t('account.portal.quantity') }}: {{ line.quantity }}</p></div>
        <p class="shrink-0 text-sm tabular-nums">{{ money(line.price, order.currency) }}</p>
      </li>
    </ul>

    <div class="flex flex-wrap gap-3"><UButton v-if="order.statusPageUrl" data-test="shopify-order-status" :href="order.statusPageUrl" external target="_blank" color="neutral" variant="outline" rel="noopener noreferrer">{{ $t('account.portal.shopifyOrderStatus') }}</UButton><UButton v-if="order.paymentUrl" data-test="shopify-payment" :href="order.paymentUrl" external target="_blank" color="neutral" rel="noopener noreferrer">{{ $t('account.portal.pay') }}</UButton><UButton color="neutral" variant="outline" :disabled="busy || !order.lines.some(line => line.variantId)" @click="$emit('buyAgain')">{{ $t('account.portal.buyAgain') }}</UButton></div>
    <p class="-mt-5 text-sm text-neutral-500">{{ $t('account.portal.buyAgainHelp') }}</p>

    <section v-if="order.shippingAddress" class="space-y-3"><h2 class="text-lg font-semibold">{{ $t('account.portal.shippingAddress') }}</h2><address class="text-sm not-italic leading-6 text-neutral-600"><span class="block">{{ order.shippingAddress.firstName }} {{ order.shippingAddress.lastName }}</span><span v-if="order.shippingAddress.company" class="block">{{ order.shippingAddress.company }}</span><span class="block">{{ order.shippingAddress.address1 }}</span><span v-if="order.shippingAddress.address2" class="block">{{ order.shippingAddress.address2 }}</span><span class="block">{{ order.shippingAddress.city }} {{ order.shippingAddress.provinceCode }} {{ order.shippingAddress.zip }}</span><span class="block">{{ order.shippingAddress.countryCode }}</span><span v-if="order.shippingAddress.phone" class="block">{{ order.shippingAddress.phone }}</span></address></section>

    <section v-if="order.fulfillments.length" class="space-y-4"><h2 class="text-lg font-semibold">{{ $t('account.portal.shipping') }}</h2><div v-for="(parcel, index) in order.fulfillments" :key="parcel.id" class="space-y-3 rounded border border-neutral-200 p-4"><div class="flex flex-wrap justify-between gap-2"><h3 class="font-medium">{{ $t('account.portal.parcel') }} {{ index + 1 }}</h3><span class="text-sm text-neutral-500">{{ status(parcel.status) }}</span></div><p v-for="line in parcel.lines" :key="line.lineItemId" class="text-sm text-neutral-600">{{ lineTitle(line.lineItemId) }} × {{ line.quantity }}</p><div v-for="tracking in parcel.tracking" :key="tracking.number || tracking.url" class="text-sm"><a v-if="tracking.url" :href="tracking.url" target="_blank" rel="noopener noreferrer" class="underline underline-offset-4">{{ tracking.company || $t('account.portal.tracking') }} {{ tracking.number }}</a><span v-else>{{ tracking.company }} {{ tracking.number }}</span><ShipmentTimeline v-if="tracking.timeline" :timeline="tracking.timeline" /></div><p v-if="parcel.receivedAt" class="text-sm text-neutral-500">{{ $t('account.portal.received') }} <time :datetime="parcel.receivedAt">{{ date(parcel.receivedAt) }}</time></p></div></section>

    <section class="space-y-4 border-t border-neutral-200 pt-6">
      <h2 class="text-lg font-semibold">{{ $t('account.portal.actions') }}</h2>
      <div class="flex flex-wrap gap-2"><UButton v-for="action in actionNames" :key="action" :data-action="action" color="neutral" :variant="selected === action ? 'solid' : 'outline'" :disabled="busy || !order.actions[action].eligible || inProgress(action)" :aria-pressed="selected === action" @click="choose(action)">{{ $t(`account.portal.action_${action}`) }}</UButton></div>
      <p v-if="hasInProgress" class="text-sm text-neutral-500">{{ $t('account.portal.requestInProgress') }}</p>
      <div v-if="selected" class="space-y-4 rounded border border-neutral-200 bg-neutral-50 p-4 sm:p-6">
        <h3 class="font-semibold">{{ $t(`account.portal.action_${selected}`) }}</h3>
        <p class="text-sm text-neutral-600">{{ $t(order.actions[selected].mode === 'review' ? 'account.portal.reviewHelp' : 'account.portal.automaticHelp') }}</p>
        <p v-if="order.actions[selected].reason" class="text-sm text-neutral-500">{{ order.actions[selected].reason }}</p>
        <UAlert v-if="invalid" color="error" :title="$t('account.portal.itemValidation')" />
        <CustomerAddressForm v-if="selected === 'change_address'" :address="order.shippingAddress" :show-default="false" :busy="busy" prefix="order-address" @save="submitAddress" @cancel="selected = null" />
        <form v-else class="order-action-form space-y-4" data-test="order-action-form" @submit.prevent="submit">
          <fieldset v-if="itemAction" class="space-y-4"><legend class="mb-3 text-sm font-medium">{{ $t('account.portal.selectItems') }}</legend><div v-for="(line, index) in order.lines" :key="line.id" class="grid gap-3 border-b border-neutral-200 pb-4 sm:grid-cols-[1fr_7rem]"><div><p class="text-sm font-medium">{{ line.title }}</p><p class="text-xs text-neutral-500">{{ line.variantTitle }}</p></div><label :for="`order-quantity-${index}`" class="text-sm">{{ $t('account.portal.quantity') }}<input :id="`order-quantity-${index}`" v-model.number="quantities[line.id]" data-test="line-quantity" type="number" min="0" :max="line.refundableQuantity" step="1" :disabled="busy || line.refundableQuantity < 1"></label><label v-if="selected === 'exchange'" :for="`order-exchange-${index}`" class="text-sm sm:col-span-2">{{ $t('account.portal.exchangeVariant') }}<select :id="`order-exchange-${index}`" v-model="replacements[line.id]" data-test="exchange-variant" :disabled="busy"><option value="">{{ $t('account.portal.chooseReplacement') }}</option><option v-for="option in exchangeOptions?.[line.id] || []" :key="option.id" :value="option.id" :disabled="!option.available">{{ option.title }}{{ option.available ? '' : ` — ${$t('account.portal.outOfStock')}` }}</option></select></label></div></fieldset>
          <label v-if="selected === 'confirm_receipt'" for="order-receipt-parcel" class="block text-sm font-medium">{{ $t('account.portal.selectParcel') }}<select id="order-receipt-parcel" v-model="fulfillmentId" data-test="receipt-parcel" :disabled="busy"><option value="">{{ $t('account.portal.selectParcel') }}</option><option v-for="parcel in receivableParcels" :key="parcel.id" :value="parcel.id">{{ $t('account.portal.parcel') }} {{ order.fulfillments.findIndex(item => item.id === parcel.id) + 1 }} — {{ parcel.tracking.map(item => item.number).filter(Boolean).join(', ') || date(parcel.createdAt) }}</option></select></label>
          <label v-if="selected !== 'confirm_receipt'" for="order-action-reason" class="block text-sm font-medium">{{ $t('account.portal.reason') }}<textarea id="order-action-reason" v-model="reason" maxlength="250" rows="3" :disabled="busy" /></label>
          <p v-if="selected === 'exchange'" class="text-sm text-neutral-500">{{ $t('account.portal.exchangeHelp') }}</p>
          <div class="flex gap-3"><UButton type="submit" color="neutral" :loading="busy" :disabled="busy">{{ $t('account.portal.submitRequest') }}</UButton><UButton type="button" color="neutral" variant="ghost" :disabled="busy" @click="() => { selected = null }">{{ $t('account.portal.cancel') }}</UButton></div>
        </form>
      </div>
    </section>
    <section v-if="order.returns.length" class="space-y-3"><h2 class="text-lg font-semibold">{{ $t('account.portal.returns') }}</h2><p v-for="(item, index) in order.returns" :key="item.id" class="text-sm text-neutral-600">{{ $t('account.portal.returns') }} {{ index + 1 }} · {{ status(item.status) }}</p></section>
    <section v-if="order.refunds.length" class="space-y-3"><h2 class="text-lg font-semibold">{{ $t('account.portal.refunds') }}</h2><p v-for="item in order.refunds" :key="item.id" class="flex justify-between gap-4 text-sm"><time :datetime="item.createdAt">{{ date(item.createdAt) }}</time><span>{{ money(item.amount, item.currency) }}</span></p></section>
    <CustomerRequestList :requests="order.requests" />
  </article>
</template>

<script setup lang="ts">
import ShipmentTimeline from '../order/ShipmentTimeline.vue'
import type { CustomerOrder, OrderAction, OrderActionInput } from '~~/types/customer-order'
import type { CustomerAddressInput } from '~~/types/customer-profile'
import CustomerAddressForm from './CustomerAddressForm.vue'
import CustomerRequestList from './CustomerRequestList.vue'
const props = defineProps<{ order: CustomerOrder; busy?: boolean; exchangeOptions?: Record<string, { id: string; title: string; available: boolean }[]> }>()
const emit = defineEmits<{ action: [input: OrderActionInput]; buyAgain: []; refresh: []; selectExchange: [] }>()
const { locale, t, te } = useI18n()
const actionNames: OrderAction[] = ['cancel', 'change_address', 'return', 'refund', 'exchange', 'confirm_receipt']
const selected = ref<OrderAction | null>(null)
const quantities = reactive<Record<string, number>>({})
const replacements = reactive<Record<string, string>>({})
const reason = ref(''), fulfillmentId = ref(''), invalid = ref(false)
let intent: { signature: string; requestId: string } | undefined
const itemAction = computed(() => selected.value && ['return', 'refund', 'exchange'].includes(selected.value))
const receivableParcels = computed(() => props.order.fulfillments.filter(item => item.status === 'SUCCESS' && !item.receivedAt))
const hasInProgress = computed(() => actionNames.some(inProgress))
function inProgress(action: OrderAction) { return props.order.requests.some(item => item.action === action && ['pending', 'executing', 'uncertain', 'approved'].includes(item.status)) }
function choose(action: OrderAction) {
  if (props.busy || !props.order.actions[action].eligible || inProgress(action)) return
  selected.value = action; invalid.value = false; reason.value = ''; fulfillmentId.value = ''; intent = undefined
  for (const line of props.order.lines) { quantities[line.id] = 0; replacements[line.id] = '' }
  if (action === 'exchange') emit('selectExchange')
}
watch(() => props.order.id, () => { selected.value = null; intent = undefined })
watch(() => props.order.requests, () => { if (selected.value && inProgress(selected.value)) selected.value = null })
function send(input: Omit<OrderActionInput, 'requestId'>) {
  if (props.busy || !props.order.actions[input.action].eligible || inProgress(input.action)) return
  const signature = JSON.stringify({ orderId: props.order.id, ...input })
  if (!intent || intent.signature !== signature) intent = { signature, requestId: crypto.randomUUID() }
  emit('action', { ...input, requestId: intent.requestId })
}
function submitAddress(address: CustomerAddressInput) { if (selected.value === 'change_address') send({ action: 'change_address', shippingAddress: { ...address, isDefault: false } }) }
function submit() {
  if (!selected.value || props.busy) return
  invalid.value = false
  const input: Omit<OrderActionInput, 'requestId'> = { action: selected.value }
  if (reason.value.trim()) input.reason = reason.value.trim()
  if (itemAction.value) {
    input.lines = []
    for (const line of props.order.lines) {
      const quantity = Number(quantities[line.id] || 0)
      if (!Number.isInteger(quantity) || quantity < 0 || quantity > line.refundableQuantity) { invalid.value = true; return }
      if (!quantity) continue
      const item: NonNullable<OrderActionInput['lines']>[number] = { lineItemId: line.id, quantity }
      if (selected.value === 'exchange') {
        const replacement = props.exchangeOptions?.[line.id]?.find(option => option.id === replacements[line.id] && option.available)
        if (!replacement) { invalid.value = true; return }
        item.exchangeVariantId = replacement.id
      }
      input.lines.push(item)
    }
    if (!input.lines.length) { invalid.value = true; return }
  }
  if (selected.value === 'confirm_receipt') {
    if (!receivableParcels.value.some(item => item.id === fulfillmentId.value)) { invalid.value = true; return }
    input.fulfillmentId = fulfillmentId.value
  }
  send(input)
}
function money(value: number, currency: string) { return new Intl.NumberFormat(locale.value, { style: 'currency', currency }).format(value) }
function date(value: string) { const parsed = new Date(value); return Number.isFinite(parsed.getTime()) ? new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(parsed) : t('account.profile.dateUnavailable') }
function status(value: string) { const key = `account.portal.shopifyStatus_${value.toLowerCase()}`; return te(key) ? t(key) : value.toLowerCase().replaceAll('_', ' ') }
function lineTitle(id: string) { return props.order.lines.find(line => line.id === id)?.title || t('account.portal.order') }
</script>

<style scoped>
.order-action-form input, .order-action-form select, .order-action-form textarea { display: block; width: 100%; margin-top: .5rem; padding: .7rem .8rem; min-height: 44px; border: 1px solid #d4d4d4; border-radius: .25rem; background: white; font-size: 1rem; font-weight: 400; }
.order-action-form input:focus, .order-action-form select:focus, .order-action-form textarea:focus { outline: 2px solid #171717; outline-offset: 2px; }
</style>
