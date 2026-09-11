<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { MerchantOrderDecision, OrderRequest } from '~~/types/customer-order'

const props = defineProps<{ request: OrderRequest; busy: boolean; blocked: boolean; locale: 'en' | 'ja' }>()
const emit = defineEmits<{ decision: [value: MerchantOrderDecision] }>()
const selected = ref<'approve' | 'reject' | null>(null)
const reason = ref('')
const uncertain = computed(() => props.blocked || ['approved', 'executing', 'uncertain'].includes(props.request.status))
const canDecide = computed(() => props.request.status === 'pending' && !uncertain.value)
const copy = computed(() => props.locale === 'ja' ? {
  details: '申請の詳細', order: '注文', created: '申請日時', updated: '最終更新', reason: 'お客様の理由', items: '対象商品', quantity: '数量', exchange: '交換先バリエーション', address: '希望する配送先', parcel: '対象の配送', native: 'Shopify で注文を確認', approve: '承認内容を確認', reject: '却下内容を確認', reconcile: 'Shopify の状態を照合', wait: '処理中または結果を確認中です。状態を照合してから次の操作を行ってください。', note: '担当者メモ（任意）', confirmApprove: '承認して実行', confirmReject: '申請を却下', cancel: '戻る', warning: '最新の注文をShopifyで確認してください。承認するとサーバーが対象数量と注文状態を再確認し、許可された処理を実行します。', reference: '申請番号', customer: '顧客', total: '注文合計', payment: '決済状態', fulfillment: '発送状態', noReason: '理由の記載はありません。',
} : {
  details: 'Request details', order: 'Order', created: 'Requested', updated: 'Last updated', reason: 'Customer reason', items: 'Requested items', quantity: 'Quantity', exchange: 'Exchange variant', address: 'Requested shipping address', parcel: 'Shipment', native: 'Review order in Shopify', approve: 'Review approval', reject: 'Review rejection', reconcile: 'Reconcile with Shopify', wait: 'This operation is in progress or its outcome needs confirmation. Reconcile its status before taking another action.', note: 'Staff note (optional)', confirmApprove: 'Approve and execute', confirmReject: 'Reject request', cancel: 'Back', warning: 'Review the current order in Shopify. Approval rechecks quantities and order state on the server, then executes the permitted operation.', reference: 'Request reference', customer: 'Customer', total: 'Order total', payment: 'Payment status', fulfillment: 'Fulfillment status', noReason: 'No reason supplied.',
})
const adminUrl = computed(() => {
  try {
    const url = new URL(props.request.adminUrl || '')
    const nativeOrder = url.hostname === 'admin.shopify.com' && /^\/store\/[^/]+\/orders\/\d+$/.test(url.pathname)
      || /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(url.hostname) && /^\/admin\/orders\/\d+$/.test(url.pathname)
    return url.protocol === 'https:' && nativeOrder && !url.username && !url.password && !url.port ? url.toString() : undefined
  } catch { return undefined }
})
const context = computed(() => props.request.merchantContext)
const amount = computed(() => context.value ? new Intl.NumberFormat(props.locale, { style: 'currency', currency: context.value.currency }).format(context.value.total) : '')
const date = (value: string) => new Date(value).toLocaleString(props.locale)
watch(() => [props.request.id, props.request.status], () => { selected.value = null; reason.value = '' })
function confirm() {
  if (!selected.value || !canDecide.value || props.busy || reason.value.length > 250) return
  emit('decision', { decision: selected.value, reason: reason.value.trim() })
  selected.value = null
}
function beginDecision(value: 'approve' | 'reject') { if (!props.busy && canDecide.value) selected.value = value }
function cancelDecision() { selected.value = null }
function reconcile() { if (!props.busy) emit('decision', { decision: 'reconcile' }) }
</script>

<template>
  <article class="rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
    <header class="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-5">
      <div><h2 class="text-lg font-semibold text-gray-950">{{ copy.details }}</h2><p class="mt-1 break-all text-xs text-gray-500">{{ copy.reference }}: {{ request.id }}</p></div>
      <UButton v-if="adminUrl" :to="adminUrl" target="_blank" rel="noopener noreferrer" color="neutral" variant="outline" icon="i-lucide-external-link">{{ copy.native }}</UButton>
    </header>
    <dl class="mt-5 grid gap-4 text-sm sm:grid-cols-2">
      <div><dt class="text-gray-500">{{ copy.order }}</dt><dd class="mt-1 break-all font-medium text-gray-900">{{ context?.orderNumber || request.orderId }}</dd></div>
      <div v-if="context"><dt class="text-gray-500">{{ copy.customer }}</dt><dd class="mt-1 break-all text-gray-900">{{ context.customerId }}</dd></div>
      <div v-if="context"><dt class="text-gray-500">{{ copy.total }}</dt><dd class="mt-1 font-medium text-gray-900">{{ amount }}</dd></div>
      <div v-if="context"><dt class="text-gray-500">{{ copy.payment }} / {{ copy.fulfillment }}</dt><dd class="mt-1 text-gray-900">{{ context.paymentStatus }} / {{ context.fulfillmentStatus }}</dd></div>
      <div><dt class="text-gray-500">{{ copy.created }}</dt><dd class="mt-1 text-gray-900">{{ date(request.createdAt) }}</dd></div>
      <div><dt class="text-gray-500">{{ copy.updated }}</dt><dd class="mt-1 text-gray-900">{{ date(request.updatedAt) }}</dd></div>
    </dl>
    <section class="mt-6"><h3 class="text-sm font-semibold text-gray-900">{{ copy.reason }}</h3><p class="mt-2 whitespace-pre-wrap break-words text-sm text-gray-700">{{ request.payload.reason || copy.noReason }}</p></section>
    <section v-if="request.payload.lines?.length" class="mt-6"><h3 class="text-sm font-semibold text-gray-900">{{ copy.items }}</h3><ul class="mt-2 divide-y divide-gray-100 rounded-lg border border-gray-200"><li v-for="line in request.payload.lines" :key="line.lineItemId" class="p-3 text-sm"><p class="break-all text-gray-700">{{ line.lineItemId }}</p><p class="mt-1 font-medium">{{ copy.quantity }}: {{ line.quantity }}</p><p v-if="line.exchangeVariantId" class="mt-1 break-all text-gray-500">{{ copy.exchange }}: {{ line.exchangeVariantId }}</p></li></ul></section>
    <section v-if="request.payload.shippingAddress" class="mt-6"><h3 class="text-sm font-semibold text-gray-900">{{ copy.address }}</h3><address class="mt-2 text-sm leading-6 text-gray-700 not-italic">{{ request.payload.shippingAddress.firstName }} {{ request.payload.shippingAddress.lastName }}<br>{{ request.payload.shippingAddress.company }}<br>{{ request.payload.shippingAddress.address1 }}<br v-if="request.payload.shippingAddress.address2">{{ request.payload.shippingAddress.address2 }}<br>{{ request.payload.shippingAddress.city }}, {{ request.payload.shippingAddress.provinceCode }} {{ request.payload.shippingAddress.zip }}<br>{{ request.payload.shippingAddress.countryCode }}<br>{{ request.payload.shippingAddress.phone }}</address></section>
    <p v-if="request.payload.fulfillmentId" class="mt-5 break-all text-sm text-gray-700">{{ copy.parcel }}: {{ request.payload.fulfillmentId }}</p>
    <p v-if="request.message" class="mt-5 rounded-lg bg-gray-50 p-3 text-sm text-gray-700" role="status">{{ request.message }}</p>
    <div v-if="uncertain" class="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4"><p class="text-sm leading-6 text-amber-950">{{ copy.wait }}</p><UButton class="mt-3" color="neutral" variant="outline" :disabled="busy" data-test="reconcile" @click="reconcile">{{ copy.reconcile }}</UButton></div>
    <div v-else-if="canDecide && !selected" class="mt-6 flex flex-wrap gap-3 border-t border-gray-100 pt-5"><UButton color="neutral" :disabled="busy" data-test="review-approve" @click="beginDecision('approve')">{{ copy.approve }}</UButton><UButton color="error" variant="outline" :disabled="busy" data-test="review-reject" @click="beginDecision('reject')">{{ copy.reject }}</UButton></div>
    <form v-if="selected && canDecide" class="mt-6 rounded-lg border border-gray-300 bg-gray-50 p-4" data-test="confirm-decision" @submit.prevent="confirm">
      <p class="text-sm leading-6 text-gray-700">{{ copy.warning }}</p><label for="merchant-note" class="mt-4 block text-sm font-medium text-gray-900">{{ copy.note }}<textarea id="merchant-note" v-model="reason" maxlength="250" rows="3" class="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-200" /></label>
      <div class="mt-4 flex flex-wrap gap-3"><UButton type="submit" :color="selected === 'reject' ? 'error' : 'neutral'" :disabled="busy">{{ selected === 'reject' ? copy.confirmReject : copy.confirmApprove }}</UButton><UButton color="neutral" variant="outline" :disabled="busy" @click="cancelDecision">{{ copy.cancel }}</UButton></div>
    </form>
  </article>
</template>
