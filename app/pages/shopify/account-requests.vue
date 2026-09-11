<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import MerchantRequestReview from '~~/components/account/MerchantRequestReview.vue'
import { useMerchantRequests } from '~~/composables/useMerchantRequests'

definePageMeta({ layout: false })
const config = useRuntimeConfig()
const route = useRoute()
const locale = computed<'en' | 'ja'>(() => String(route.query.locale || '').startsWith('ja') || route.path.startsWith('/ja/') ? 'ja' : 'en')
const clientId = String(config.public.shopifyAppClientId || '')
useHead({
  title: 'Order requests · OZERO',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }, { name: 'shopify-api-key', content: clientId, tagPriority: 'high' }],
  script: clientId ? [{ src: 'https://cdn.shopify.com/shopifycloud/app-bridge.js', tagPosition: 'head' }] : [],
})
const { requests, loading, busyId, error, requiresReopen, needsReconciliation, pageInfo, load, loadMore, decide } = useMerchantRequests()
const selectedId = ref('')
const filter = ref('active')
function setFilter(value: string) { filter.value = value }
const selected = computed(() => requests.value.find(item => item.id === selectedId.value))
const visible = computed(() => requests.value.filter(item => filter.value === 'all' || !['completed', 'rejected'].includes(item.status)).toSorted((a, b) => b.createdAt.localeCompare(a.createdAt)))
watch(visible, items => { if (!items.some(item => item.id === selectedId.value)) selectedId.value = items[0]?.id || '' })
const labels = computed(() => locale.value === 'ja' ? {
  title: '注文に関する申請', subtitle: 'お客様からの申請を確認し、Shopify の最新の状態に基づいて対応します。', refresh: '更新', active: '対応中', all: 'すべて', loading: '申請を読み込んでいます…', empty: '表示する申請はありません。', choose: '申請を選択して詳細を確認してください。', setup: 'Shopify アプリのクライアントIDを設定してください。', access: 'Shopify 管理画面からアプリを開き直してください。', error: '状態を確認できませんでした。再読み込みするか、処理中の申請を照合してください。', status: { pending: '確認待ち', approved: '承認済み・処理待ち', executing: '処理中', uncertain: '結果を確認中', completed: '完了', rejected: '却下' }, action: { cancel: '注文キャンセル', change_address: '配送先変更', return: '返品', refund: '返金', exchange: '交換', confirm_receipt: '受取確認' },
} : {
  title: 'Order requests', subtitle: 'Review customer requests and act on the latest Shopify order state.', refresh: 'Refresh', active: 'Active', all: 'All requests', loading: 'Loading requests…', empty: 'No requests to show.', choose: 'Select a request to review its details.', setup: 'Configure the Shopify app client ID to open merchant requests.', access: 'Open this app again from your Shopify admin.', error: 'The latest state could not be confirmed. Refresh the list or reconcile the affected request.', status: { pending: 'Needs review', approved: 'Approved · awaiting processing', executing: 'Processing', uncertain: 'Needs confirmation', completed: 'Completed', rejected: 'Rejected' }, action: { cancel: 'Cancel order', change_address: 'Change address', return: 'Return', refund: 'Refund', exchange: 'Exchange', confirm_receipt: 'Receipt confirmation' },
})
onMounted(() => { if (clientId) void load() })
</script>

<template>
  <main class="min-h-screen bg-[#f1f1f1] px-4 py-6 text-gray-950 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-7xl">
      <header class="mb-6 flex flex-wrap items-center justify-between gap-4"><div><p class="mb-1 text-xs font-semibold tracking-[0.16em] text-gray-500">OZERO</p><h1 class="text-2xl font-semibold tracking-tight">{{ labels.title }}</h1><p class="mt-2 text-sm text-gray-600">{{ labels.subtitle }}</p></div><UButton color="neutral" variant="outline" icon="i-lucide-refresh-cw" :loading="loading" :disabled="!!busyId || !clientId" @click="load">{{ labels.refresh }}</UButton></header>
      <div v-if="!clientId || requiresReopen || error" role="alert" class="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">{{ !clientId ? labels.setup : requiresReopen ? labels.access : locale === 'ja' ? labels.error : error }}</div>
      <div class="mb-4 flex gap-2" role="group" :aria-label="locale === 'ja' ? '表示する申請' : 'Request filter'"><UButton v-for="mode in ['active', 'all']" :key="mode" color="neutral" :variant="filter === mode ? 'solid' : 'outline'" :aria-pressed="filter === mode" @click="setFilter(mode)">{{ mode === 'active' ? labels.active : labels.all }}</UButton></div>
      <p v-if="loading && !requests.length" role="status" class="rounded-xl border border-gray-200 bg-white p-8 text-sm text-gray-600">{{ labels.loading }}</p>
      <p v-else-if="!visible.length && !error && clientId" class="rounded-xl border border-gray-200 bg-white p-8 text-sm text-gray-600">{{ labels.empty }}</p>
      <div v-else-if="visible.length" class="grid items-start gap-5 lg:grid-cols-[minmax(260px,0.75fr)_minmax(0,1.75fr)]">
        <nav :aria-label="labels.title" class="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm"><ul class="divide-y divide-gray-100"><li v-for="item in visible" :key="item.id"><button class="w-full border-l-[3px] p-4 text-left transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gray-700" :class="selectedId === item.id ? 'border-l-gray-900 bg-gray-50' : 'border-l-transparent'" :aria-current="selectedId === item.id ? 'true' : undefined" @click="selectedId = item.id"><span class="block text-sm font-semibold">{{ labels.action[item.action] }}</span><span class="mt-1 block break-all text-xs text-gray-500">{{ item.merchantContext?.orderNumber || item.orderId }}</span><span class="mt-3 inline-block rounded-md px-2 py-1 text-xs font-medium" :class="['uncertain', 'executing'].includes(item.status) ? 'bg-amber-100 text-amber-900' : item.status === 'completed' ? 'bg-green-50 text-green-800' : 'bg-gray-100 text-gray-700'">{{ labels.status[item.status] }}</span></button></li></ul></nav>
        <MerchantRequestReview v-if="selected" :request="selected" :busy="!!busyId" :blocked="needsReconciliation(selected.id)" :locale="locale" @decision="decide(selected!.id, $event)" />
        <p v-else class="rounded-xl border border-gray-200 bg-white p-8 text-sm text-gray-600">{{ labels.choose }}</p>
      </div>
      <UButton v-if="pageInfo.hasNextPage" class="mt-5" color="neutral" variant="outline" :loading="loading" :disabled="!!busyId" @click="loadMore">{{ locale === 'ja' ? 'さらに読み込む' : 'Load more requests' }}</UButton>
    </div>
  </main>
</template>
