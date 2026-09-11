import { createCustomerAccountApi, type CustomerAccountApi } from '~~/services/api/customer-account'
import type { AuthUser } from '~~/types/auth'

export function useCustomerAccount<T>(loader: (api: CustomerAccountApi) => Promise<T>) {
  const fetcher = useRequestFetch() as typeof $fetch
  const session = ref<{ user: AuthUser | null; sessionKey: string | null }>({ user: null, sessionKey: null })
  const data = shallowRef<T | null>(null)
  const pending = ref(false)
  const busy = ref(false)
  const error = ref('')
  const message = ref('')
  const route = useRoute()
  const localePath = useLocalePath()
  const { t } = useI18n()
  const api = createCustomerAccountApi(fetcher, () => session.value.sessionKey)
  let generation = 0
  let live = true
  const loginUrl = computed(() => localePath({ path: '/login', query: { redirect: route.fullPath } }))

  function fail(value: unknown) {
    const failure = value as { statusCode?: number; status?: number; data?: { statusMessage?: string; message?: string } }
    if (failure.statusCode === 401 || failure.status === 401) { session.value = { user: null, sessionKey: null }; data.value = null; generation++ }
    if (failure.statusCode === 409 || failure.status === 409) { data.value = null; generation++ }
    error.value = failure.data?.statusMessage || failure.data?.message || t('account.portal.error')
  }
  async function load() {
    const current = ++generation
    pending.value = true
    error.value = ''
    try {
      const identity = await fetcher<{ user: AuthUser | null; sessionKey: string | null }>('/api/shopify/auth/session', { retry: 0 })
      if (!live || current !== generation) return
      if (identity.sessionKey !== session.value.sessionKey) { data.value = null; message.value = '' }
      session.value = identity
      if (!identity.user) return
      const value = await loader(api)
      if (live && current === generation) data.value = value
    }
    catch (value) { if (live && current === generation) { pending.value = false; fail(value) } }
    finally { if (live && current === generation) pending.value = false }
  }
  async function submit<R>(work: (client: CustomerAccountApi) => Promise<R>, refresh = true): Promise<R | undefined> {
    if (busy.value || !session.value.user) return
    const key = session.value.sessionKey
    busy.value = true
    error.value = ''; message.value = ''
    try {
      const result = await work(api)
      if (!live || key !== session.value.sessionKey) return
      if (refresh) await load()
      return result
    }
    catch (value) { if (live && key === session.value.sessionKey) fail(value) }
    finally { busy.value = false }
  }
  async function focused() {
    const key = session.value.sessionKey
    try {
      const identity = await fetcher<{ user: AuthUser | null; sessionKey: string | null }>('/api/shopify/auth/session', { retry: 0 })
      if (!live || key !== session.value.sessionKey) return
      if (identity.sessionKey !== key) { generation++; pending.value = false; data.value = null; session.value = identity; await load() }
    } catch (value) { if (live && key === session.value.sessionKey) fail(value) }
  }
  onMounted(() => window.addEventListener('focus', focused))
  onBeforeUnmount(() => { live = false; generation++; window.removeEventListener('focus', focused) })
  return { session, data, pending, busy, error, message, loginUrl, load, submit, api }
}
