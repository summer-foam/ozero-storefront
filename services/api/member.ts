import type { AccountAddress, AccountHome, AccountProfile, PaginatedResult, SavedItem } from '~~/types/account'
import {
  mapAccountAddresses,
  mapAccountProfile,
  mapMemberHome,
  mapSavedItems,
} from '~~/services/adapters/member.adapter'

export interface UpdateAccountProfileRequest {
  userName: string
  gender: number
  birthday: string
  tel: string
  countryRegion: string
  photo: string
}

export interface ChangePasswordRequest {
  newPassword: string
  confirmPassword: string
  oldPassword: string
}

export interface SaveAccountAddressRequest {
  id?: number | string
  customerId: number | string
  countryRegion: string
  firstName: string
  lastName: string
  address: string
  location?: string
  city: string
  state?: string
  zipCode: string
  phone: string
  isDefault?: boolean
  type?: number
}

export interface SavedItemsRequest {
  pageIndex: number
  pageSize: number
}

export interface CollectRequest {
  targetId: number | string
  type: number
}

function shouldUseMock(): boolean {
  try {
    const config = useRuntimeConfig()
    const apiBase = String(config.public.apiBase ?? '')
    if (apiBase.replace(/\/$/, '') === '/api/mock') return false
    return !!config.public.useMock
  } catch {
    return true
  }
}

export async function getAccountProfile(): Promise<AccountProfile> {
  if (shouldUseMock()) return mapAccountProfile(undefined)

  const raw = await createApiClient()('/Member/GetMyInformation', {
    method: 'GET',
  })

  return mapAccountProfile(raw)
}

export async function updateAccountProfile(body: UpdateAccountProfileRequest) {
  return createApiClient()('/Member/UpdateMyInformation', {
    method: 'POST',
    body,
  })
}

export async function changeAccountPassword(body: ChangePasswordRequest) {
  return createApiClient()('/Member/ChangePass', {
    method: 'POST',
    body,
  })
}

export async function getAccountAddresses(type: 0 | 1 = 0): Promise<AccountAddress[]> {
  if (shouldUseMock()) return mapAccountAddresses(undefined)

  const raw = await createApiClient()('/Member/GetAddresses', {
    method: 'GET',
    query: { type },
  })

  return mapAccountAddresses(raw)
}

export async function saveAccountAddress(body: SaveAccountAddressRequest) {
  return createApiClient()('/Member/SaveAddresses', {
    method: 'POST',
    body,
  })
}

export async function deleteAccountAddress(id: number | string) {
  if (shouldUseMock()) return { msg: 'Address deleted.' }

  const config = useRuntimeConfig()
  const apiBase = String(config.public.apiBase ?? '').replace(/\/$/, '')
  if (apiBase === '/api/mock') {
    return createApiClient()('/Member/DeleteAddress', {
      method: 'DELETE',
      query: { id },
    })
  }

  // TODO(backend): Replace this guard with the verified Tarbo member-address
  // delete endpoint. The current Apifox member docs expose GetAddresses and
  // SaveAddresses only, and probed DeleteAddress/DeleteAddresses routes return 404.
  throw new Error('Address deletion needs a backend endpoint before it can be enabled.')
}

export async function getMemberHome(): Promise<AccountHome> {
  if (shouldUseMock()) return mapMemberHome(undefined)

  const raw = await createApiClient()('/member/GetMemberHomeData', {
    method: 'GET',
  })

  return mapMemberHome(raw)
}

export async function getSavedItems(body: SavedItemsRequest): Promise<PaginatedResult<SavedItem>> {
  if (shouldUseMock()) return mapSavedItems(undefined)

  const raw = await createApiClient()('/member/getCollect', {
    method: 'POST',
    body,
  })

  return mapSavedItems(raw)
}

export async function toggleCollect(body: CollectRequest) {
  return createApiClient()('/member/collect', {
    method: 'POST',
    body,
  })
}
