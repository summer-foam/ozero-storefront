import { computed, reactive, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useProductDetail } from '~~/composables/useProductDetail'
import { useProductPurchase, type ProductPurchase } from '~~/composables/useProductPurchase'
import type { ProductCard, ProductDetail } from '~~/types/product'

const MAX_RECOMMENDATIONS = 10
const EMPTY_PRODUCT: ProductCard = { id: '', slug: '', title: '', image: '', price: 0, currency: 'USD', available: false }

export interface ProductRecommendationState {
  product: ProductCard
  detail: ProductDetail | null
  purchase: ProductPurchase
  open: boolean
  pending: boolean
  adding: boolean
  error: string
}
export interface ProductRecommendationsController {
  readonly items: ProductRecommendationState[]
  openOptions: (productId: string) => Promise<void>
  closeOptions: (productId: string) => void
  retry: (productId: string) => Promise<void>
  add: (productId: string) => Promise<void>
  selectColor: (productId: string, color: string) => void
  selectSize: (productId: string, size: string) => void
}
interface Slot { active: boolean; generation: number; state: ProductRecommendationState; fetcher: ReturnType<typeof useProductDetail> }

export function useProductRecommendations(products: MaybeRefOrGetter<readonly ProductCard[]>): ProductRecommendationsController {
  const market = useStorefrontMarket()
  const slots: Slot[] = Array.from({ length: MAX_RECOMMENDATIONS }, () => {
    const base = reactive({ product: EMPTY_PRODUCT, detail: null as ProductDetail | null, open: false, pending: false, adding: false, error: '' })
    const purchase = useProductPurchase(() => base.detail)
    return reactive({ active: false, generation: 0, state: Object.assign(base, { purchase }), fetcher: useProductDetail() }) as Slot
  })
  const visibleItems = computed(() => slots.filter(slot => slot.active).map(slot => slot.state))
  const slotFor = (productId: string) => slots.find(slot => slot.active && slot.state.product.id === productId)
  function clearLoaded(slot: Slot) {
    slot.generation++
    slot.state.detail = null
    slot.state.pending = false
    slot.state.adding = false
    slot.state.error = ''
  }
  async function load(slot: Slot) {
    if (slot.state.pending || !slot.active) return
    const generation = ++slot.generation
    const productId = slot.state.product.id
    const marketKey = `${market.countryCode.value}:${market.language.value}`
    slot.state.pending = true
    slot.state.error = ''
    try {
      const detail = await slot.fetcher.fetchById(productId)
      if (slot.generation !== generation || slot.state.product.id !== productId) return
      if (`${market.countryCode.value}:${market.language.value}` !== marketKey) return
      if (!detail) { slot.state.error = 'commerce.pdp.optionsError'; return }
      slot.state.detail = detail
    } catch {
      if (slot.generation === generation) slot.state.error = 'commerce.pdp.optionsError'
    } finally {
      if (slot.generation === generation) slot.state.pending = false
    }
  }
  watch(() => [...toValue(products)], (next) => {
    slots.forEach((slot, index) => {
      const product = next[index]
      if (!product) {
        clearLoaded(slot); slot.active = false; slot.state.open = false; slot.state.product = EMPTY_PRODUCT; return
      }
      const changed = !slot.active || slot.state.product.id !== product.id
      slot.active = true
      slot.state.product = product
      if (changed) { clearLoaded(slot); slot.state.open = false }
    })
  }, { immediate: true, deep: false, flush: 'sync' })
  async function openOptions(productId: string) { const slot = slotFor(productId); if (!slot) return; slot.state.open = true; if (!slot.state.detail) await load(slot) }
  function closeOptions(productId: string) { const slot = slotFor(productId); if (slot) slot.state.open = false }
  async function retry(productId: string) { const slot = slotFor(productId); if (slot) await load(slot) }
  async function add(productId: string) {
    const slot = slotFor(productId)
    if (!slot || slot.state.adding || slot.state.purchase.isSubmitting) return
    slot.state.adding = true
    try { await slot.state.purchase.submit() } finally { slot.state.adding = false }
  }
  watch([() => market.countryCode.value, () => market.language.value], () => {
    for (const slot of slots) { if (!slot.active) continue; const reopen = slot.state.open; clearLoaded(slot); if (reopen) void load(slot) }
  }, { flush: 'sync' })
  function selectColor(productId: string, color: string) { const slot = slotFor(productId); if (slot) slot.state.purchase.selectedColor = color }
  function selectSize(productId: string, size: string) { const slot = slotFor(productId); if (slot) slot.state.purchase.selectedSize = size }
  return { get items() { return visibleItems.value }, openOptions, closeOptions, retry, add, selectColor, selectSize }
}
