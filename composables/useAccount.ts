import type {
  ChangePasswordRequest,
  SaveAccountAddressRequest,
  SavedItemsRequest,
  UpdateAccountProfileRequest,
} from '~~/services/api/member'
import type { OrderDetailRequest, OrderListRequest } from '~~/services/api/order'
import {
  changeAccountPassword,
  deleteAccountAddress,
  getAccountAddresses,
  getAccountProfile,
  getMemberHome,
  getSavedItems,
  saveAccountAddress,
  toggleCollect,
  updateAccountProfile,
} from '~~/services/api/member'
import { getOrderDetail, getOrderList } from '~~/services/api/order'

function isUnauthorizedAccountError(error: unknown): boolean {
  const candidate = error as {
    status?: number
    statusCode?: number
    statusMessage?: string
    message?: string
    response?: { status?: number, _data?: { message?: string } }
  }
  const status = candidate?.statusCode ?? candidate?.status ?? candidate?.response?.status
  const message = [
    candidate?.statusMessage,
    candidate?.message,
    candidate?.response?._data?.message,
  ].filter(Boolean).join(' ')

  return status === 401 || message.includes('Login status invalid')
}

export function useAccount() {
  const route = useRoute()
  const authStore = useAuthStore()
  const auth = useAuth()
  const localePath = useLocalePath()

  function loginRedirect() {
    return {
      path: '/login',
      query: { redirect: route.fullPath || '/account' },
    }
  }

  async function redirectToLogin() {
    await navigateTo(localePath(loginRedirect()))
  }

  async function handleAccountError(error: unknown): Promise<never> {
    if (isUnauthorizedAccountError(error)) {
      authStore.logoutLocal()
      await redirectToLogin()
    }

    throw error
  }

  async function ensureAccountSession() {
    if (authStore.token && authStore.currentUser) return true

    if (authStore.token && !authStore.currentUser) {
      try {
        await auth.verifyToken(authStore.token)
        return true
      }
      catch (error) {
        return handleAccountError(error)
      }
    }

    await redirectToLogin()
    return false
  }

  async function withAccountRequest<T>(request: () => Promise<T>): Promise<T> {
    try {
      return await request()
    }
    catch (error) {
      return handleAccountError(error)
    }
  }

  async function loadDashboard() {
    return withAccountRequest(async () => {
      const [home, profile] = await Promise.all([
        getMemberHome(),
        getAccountProfile(),
      ])

      return { home, profile }
    })
  }

  async function loadOrders(request: OrderListRequest = {}) {
    return withAccountRequest(() => getOrderList({
      pageIndex: 1,
      pageSize: 10,
      ...request,
    }))
  }

  async function loadOrderDetail(orderNumber: string, request: Omit<OrderDetailRequest, 'orderNumber'> = {}) {
    return withAccountRequest(() => getOrderDetail({
      ...request,
      orderNumber,
    }))
  }

  async function loadProfile() {
    return withAccountRequest(() => getAccountProfile())
  }

  async function loadAddresses(type: 0 | 1 = 0) {
    return withAccountRequest(() => getAccountAddresses(type))
  }

  async function loadSavedItems(request: SavedItemsRequest = { pageIndex: 1, pageSize: 12 }) {
    return withAccountRequest(() => getSavedItems(request))
  }

  async function submitProfile(body: UpdateAccountProfileRequest) {
    return withAccountRequest(() => updateAccountProfile(body))
  }

  async function submitAddress(body: SaveAccountAddressRequest) {
    return withAccountRequest(() => saveAccountAddress(body))
  }

  async function deleteAddress(id: string | number) {
    return withAccountRequest(() => deleteAccountAddress(id))
  }

  async function submitPassword(body: ChangePasswordRequest) {
    return withAccountRequest(() => changeAccountPassword(body))
  }

  async function toggleSavedItem(targetId: string | number, type = 0) {
    return withAccountRequest(() => toggleCollect({ targetId, type }))
  }

  return {
    ensureAccountSession,
    handleAccountError,
    loadDashboard,
    loadOrders,
    loadOrderDetail,
    loadProfile,
    loadAddresses,
    loadSavedItems,
    submitProfile,
    submitAddress,
    deleteAddress,
    submitPassword,
    toggleSavedItem,
  }
}
