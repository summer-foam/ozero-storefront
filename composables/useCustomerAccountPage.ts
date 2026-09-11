import type { CustomerProfile, CustomerProfileInput, CustomerAddress, CustomerAddressInput } from '~~/types/customer-profile'
import type { CustomerOrder, CustomerOrderPage, OrderActionInput, OrderRequest } from '~~/types/customer-order'
interface PageData { profile?: CustomerProfile; addresses?: CustomerAddress[]; orders?: CustomerOrderPage; order?: CustomerOrder; requests?: OrderRequest[] }
export function useCustomerAccountPage(props: { section: 'profile' | 'addresses' | 'orders' | 'order' | 'requests'; orderId?: string }) {
const { t, locale } = useI18n()
const localePath = useLocalePath()
const cart = useCartStore()
const market = useStorefrontMarket()
const account = useCustomerAccount<PageData>(async (api) => {
  if (props.section === 'profile') return { profile: await api.request<CustomerProfile>('/profile') }
  if (props.section === 'addresses') return { addresses: await api.request<CustomerAddress[]>('/addresses') }
  if (props.section === 'requests') return { requests: await api.request<OrderRequest[]>('/requests') }
  if (props.section === 'order') return { order: await api.request<CustomerOrder>(`/orders/${encodeURIComponent(props.orderId || '')}`) }
  return { orders: await api.request<CustomerOrderPage>('/orders') }
})
const emailChallenge = ref<{ requestId: string; expiresAt: number; resendAt: number; newEmail: string } | null>(null)
const editingAddress = ref(false)
const selectedAddress = ref<CustomerAddress | null>(null)
const exchangeOptions = ref<Record<string, { id: string; title: string; available: boolean }[]>>({})
watch(() => account.session.value.sessionKey, () => { emailChallenge.value = null; editingAddress.value = false; exchangeOptions.value = {} })
watch(() => props.orderId, () => { void account.load() })
useSeoMeta({ title: () => t(`account.portal.${props.section === 'order' ? 'order' : props.section}`), description: () => t('account.portal.description'), robots: 'noindex,nofollow' })

async function saveProfile(input: CustomerProfileInput) {
  const result = await account.submit(api => api.request<CustomerProfile>('/profile', { method: 'PATCH', body: input }))
  if (result) account.message.value = t('account.portal.saved')
}
async function startEmail(newEmail: string) {
  const result = await account.submit(api => api.request<{ requestId: string; expiresAt: number; resendAt: number }>('/email/start', { method: 'POST', body: { newEmail, locale: locale.value } }), false)
  if (result) emailChallenge.value = { ...result, newEmail }
}
async function verifyEmail(input: { requestId: string; oldCode: string; newCode: string }) {
  const result = await account.submit(api => api.request<{ ok: boolean }>('/email/verify', { method: 'POST', body: input }), false)
  if (result?.ok) {
    account.data.value = null; account.session.value = { user: null, sessionKey: null }
    await navigateTo(localePath({ path: '/login', query: { changed: 'email', redirect: localePath('/account/settings') } }))
  }
}
function editAddress(address: CustomerAddress | null) { selectedAddress.value = address; editingAddress.value = true }
async function saveAddress(input: CustomerAddressInput) {
  const id = selectedAddress.value?.id
  const result = await account.submit(api => api.request<{ ok: boolean }>(id ? `/addresses/${encodeURIComponent(id)}` : '/addresses', { method: id ? 'PATCH' : 'POST', body: input }))
  if (result) { editingAddress.value = false; account.message.value = t('account.portal.saved') }
}
async function deleteAddress(id: string) {
  if (!window.confirm(t('account.portal.confirmDelete'))) return
  await account.submit(api => api.request(`/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' }))
}
async function defaultAddress(id: string) { await account.submit(api => api.request(`/addresses/${encodeURIComponent(id)}/default`, { method: 'POST' })) }
async function loadMore() {
  const previous = account.data.value?.orders
  if (!previous?.pageInfo.hasNextPage) return
  const next = await account.submit(api => api.request<CustomerOrderPage>('/orders', { query: { after: previous.pageInfo.endCursor || undefined } }), false)
  if (next && account.data.value) account.data.value = { orders: { ...next, orders: [...previous.orders, ...next.orders.filter(order => !previous.orders.some(item => item.id === order.id))] } }
}
async function orderAction(input: OrderActionInput) {
  const id = account.data.value?.order?.id
  if (!id) return
  const result = await account.submit(api => api.request<OrderRequest>(`/orders/${encodeURIComponent(id)}/actions`, { method: 'POST', body: input }))
  if (result) account.message.value = t('account.portal.requestSubmitted')
}
async function loadExchangeOptions() {
  const ids = [...new Set(account.data.value?.order?.lines.map(line => line.productId).filter((id): id is string => Boolean(id)))]
  const result = await account.submit(api => api.request<Record<string, { id: string; title: string; available: boolean }[]>>('/variant-options', { method: 'POST', body: { productIds: ids, locale: locale.value } }), false)
  if (result) exchangeOptions.value = Object.fromEntries((account.data.value?.order?.lines || []).map(line => [line.id, line.productId ? result[line.productId] || [] : []]))
}
async function buyAgain() {
  const order = account.data.value?.order
  if (!order || account.busy.value) return
  account.busy.value = true
  let failed = false
  try {
    if (!await cart.ensureCurrentMarket()) { account.error.value = t('account.portal.error'); return }
    for (const line of order.lines) {
      if (!line.variantId || !line.productId) { failed = true; continue }
      try {
        const result = await cart.addItem({ id: line.variantId, productId: line.productId, skuId: line.variantId, title: line.title, quantity: line.quantity, price: line.price, image: line.image, variant: line.variantTitle, currency: market.market.value.currency })
        if (!result.success) failed = true
      } catch { failed = true }
    }
    account.message.value = t(failed ? 'account.portal.cartPartial' : 'account.portal.cartAdded')
  } finally { account.busy.value = false }
}

return { account, emailChallenge, editingAddress, selectedAddress, exchangeOptions, saveProfile, startEmail, verifyEmail, editAddress, saveAddress, deleteAddress, defaultAddress, loadMore, orderAction, loadExchangeOptions, buyAgain }
}
