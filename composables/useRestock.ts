import type { AuthUser } from '~~/types/auth'
import type { RestockStatus, RestockSubscription } from '~~/types/restock'
import {
  cancelRestockSubscription,
  getRestockConfig,
  getRestockSession,
  getRestockSubscriptions,
  subscribeToRestock,
} from '~~/services/api/restock'

export interface RestockCandidate {
  variantId: string
  title: string
  variantTitle: string
}

export interface RestockController {
  enabled: boolean
  session: { user: AuthUser | null; sessionKey: string | null }
  subscriptions: RestockSubscription[]
  loading: boolean
  busy: boolean
  error: string
  modalOpen: boolean
  candidate: RestockCandidate | null
  subscriptionStatus: RestockStatus | null
  confirmed: boolean
  initialize: (options?: { loadSubscriptions?: boolean }) => Promise<void>
  request: (candidate: RestockCandidate, productPath: string) => Promise<void>
  confirm: () => Promise<void>
  cancel: (id: string) => Promise<void>
  cancelCurrent: () => Promise<void>
  close: () => void
}

const SHOPIFY_VARIANT_ID = /^gid:\/\/shopify\/ProductVariant\/\d+$/
const RENEWABLE_STATUSES = new Set<RestockStatus>(['cancelled', 'notified', 'expired'])

export function readRestockReturnIntent(query: Record<string, unknown>): string | null {
  const variantId = typeof query.variant === 'string' ? query.variant : ''
  return query.restock === 'confirm' && SHOPIFY_VARIANT_ID.test(variantId) ? variantId : null
}

function failureMessage(value: unknown, fallback: string): string {
  const failure = value as { data?: { statusMessage?: string; message?: string } }
  return failure.data?.statusMessage || failure.data?.message || fallback
}

function failureStatus(value: unknown): number | undefined {
  const failure = value as { status?: number; statusCode?: number }
  return failure.statusCode ?? failure.status
}

export function useRestock(): RestockController {
  const fetcher = useRequestFetch() as typeof $fetch
  const localePath = useLocalePath()
  const market = useStorefrontMarket()
  const { t } = useI18n()
  const enabled = ref(false)
  const session = ref<{ user: AuthUser | null; sessionKey: string | null }>({ user: null, sessionKey: null })
  const subscriptions = ref<RestockSubscription[]>([])
  const loading = ref(false)
  const busy = ref(false)
  const error = ref('')
  const modalOpen = ref(false)
  const candidate = ref<RestockCandidate | null>(null)
  const subscriptionStatus = ref<RestockStatus | null>(null)
  const confirmed = computed(() => subscriptionStatus.value === 'waiting')
  let loadSubscriptions = false
  let privateLoadedKey: string | null = null
  let initializeGeneration = 0
  let requestGeneration = 0
  let refreshSequence = 0
  let identityEpoch = 0
  let live = true

  function clearPrivateState() {
    privateLoadedKey = null
    subscriptions.value = []
    modalOpen.value = false
    candidate.value = null
    subscriptionStatus.value = null
    error.value = ''
  }

  type SessionToken = { epoch: number; key: string | null }
  function isCurrent(token: SessionToken): boolean {
    return live && token.epoch === identityEpoch && token.key === session.value.sessionKey
  }

  function handleFailure(value: unknown, token?: SessionToken, clearConflict = false) {
    if (token && !isCurrent(token)) return
    if (failureStatus(value) === 401 || clearConflict && failureStatus(value) === 409) {
      identityEpoch++
      session.value = { user: null, sessionKey: null }
      clearPrivateState()
    }
    error.value = failureMessage(value, t('commerce.restock.error'))
  }

  async function refreshSession(): Promise<SessionToken | null> {
    const sequence = ++refreshSequence
    try {
      const identity = await getRestockSession(fetcher)
      if (!live || sequence !== refreshSequence) return null
      const changed = session.value.sessionKey !== identity.sessionKey || session.value.user?.id !== identity.user?.id
      if (changed) {
        identityEpoch++
        clearPrivateState()
      }
      session.value = identity
      return { epoch: identityEpoch, key: identity.sessionKey }
    } catch (value) {
      if (live && sequence === refreshSequence) handleFailure(value, { epoch: identityEpoch, key: session.value.sessionKey })
      throw value
    }
  }

  async function readSubscriptions(token: SessionToken): Promise<boolean> {
    if (!token.key || !isCurrent(token)) return false
    try {
      const result = await getRestockSubscriptions(token.key, fetcher)
      if (!isCurrent(token)) return false
      subscriptions.value = result.subscriptions
      privateLoadedKey = token.key
      return true
    } catch (value) {
      if (isCurrent(token)) handleFailure(value, token, true)
      throw value
    }
  }

  async function initialize(options: { loadSubscriptions?: boolean } = {}) {
    const current = ++initializeGeneration
    loadSubscriptions = Boolean(options.loadSubscriptions)
    loading.value = true
    error.value = ''
    try {
      const config = await getRestockConfig(fetcher)
      if (!live || current !== initializeGeneration) return
      enabled.value = config.enabled
      if (!config.enabled) {
        refreshSequence++
        identityEpoch++
        session.value = { user: null, sessionKey: null }
        clearPrivateState()
        return
      }
      const token = await refreshSession()
      if (!token || !live || current !== initializeGeneration || !loadSubscriptions || !session.value.user || !token.key) return
      await readSubscriptions(token)
    } catch (value) {
      if (live && current === initializeGeneration && !error.value) error.value = failureMessage(value, t('commerce.restock.error'))
    } finally {
      if (live && current === initializeGeneration) loading.value = false
    }
  }

  async function request(next: RestockCandidate, productPath: string) {
    if (!enabled.value || busy.value || !SHOPIFY_VARIANT_ID.test(next.variantId)) return
    const operation = ++requestGeneration
    candidate.value = next
    subscriptionStatus.value = null
    modalOpen.value = true
    busy.value = true
    error.value = ''
    try {
      const token = await refreshSession()
      if (!token || operation !== requestGeneration) return
      if (!session.value.user || !token.key) {
        modalOpen.value = false
        candidate.value = null
        const redirect = localePath({ path: productPath, query: { variant: next.variantId, restock: 'confirm' } })
        const login = localePath('/login')
        await navigateTo(`${login}?redirect=${encodeURIComponent(redirect)}`)
        return
      }
      candidate.value = next
      modalOpen.value = true
      if (privateLoadedKey !== token.key && !await readSubscriptions(token)) return
      if (!isCurrent(token) || operation !== requestGeneration) return
      candidate.value = next
      subscriptionStatus.value = subscriptions.value.find(item => item.variantId === next.variantId)?.status ?? null
      modalOpen.value = true
    } catch (value) {
      if (operation === requestGeneration && !error.value) error.value = failureMessage(value, t('commerce.restock.error'))
    } finally {
      if (operation === requestGeneration) busy.value = false
    }
  }

  async function confirm() {
    const selected = candidate.value
    const key = session.value.sessionKey
    const token = { epoch: identityEpoch, key }
    if (!enabled.value || !selected || !key || busy.value || subscriptionStatus.value && !RENEWABLE_STATUSES.has(subscriptionStatus.value)) return
    busy.value = true
    error.value = ''
    try {
      const result = await subscribeToRestock({
        variantId: selected.variantId,
        locale: market.locale.value,
        country: market.countryCode.value,
      }, key, fetcher)
      if (!isCurrent(token)) return
      subscriptions.value = [result.subscription, ...subscriptions.value.filter(item => item.id !== result.subscription.id)]
      subscriptionStatus.value = result.subscription.status
    } catch (value) {
      if (isCurrent(token)) handleFailure(value, token)
    } finally {
      busy.value = false
    }
  }

  async function cancel(id: string) {
    const key = session.value.sessionKey
    const token = { epoch: identityEpoch, key }
    if (!key || busy.value) return
    busy.value = true
    error.value = ''
    try {
      await cancelRestockSubscription(id, key, fetcher)
      if (isCurrent(token)) subscriptions.value = subscriptions.value.filter(item => item.id !== id)
    } catch (value) {
      if (isCurrent(token)) handleFailure(value, token)
    } finally {
      busy.value = false
    }
  }

  async function cancelCurrent() {
    const id = subscriptions.value.find(item => item.variantId === candidate.value?.variantId)?.id
    if (!id) return
    await cancel(id)
    if (!error.value) close()
  }

  function close() {
    if (busy.value) return
    modalOpen.value = false
    candidate.value = null
    subscriptionStatus.value = null
    error.value = ''
  }

  async function focused() {
    if (!enabled.value) return
    try {
      const token = await refreshSession()
      if (token?.key && loadSubscriptions && privateLoadedKey !== token.key) await readSubscriptions(token)
    } catch (value) {
      if (live && !error.value) error.value = failureMessage(value, t('commerce.restock.error'))
    }
  }
  onMounted(() => window.addEventListener('focus', focused))
  onBeforeUnmount(() => { live = false; initializeGeneration++; requestGeneration++; refreshSequence++; identityEpoch++; window.removeEventListener('focus', focused) })

  return reactive({
    enabled, session, subscriptions, loading, busy, error, modalOpen, candidate, subscriptionStatus, confirmed,
    initialize, request, confirm, cancel, cancelCurrent, close,
  }) as RestockController
}
