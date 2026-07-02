import type {
  AccountAddress,
  AccountHome,
  AccountProfile,
  PaginatedResult,
  SavedItem,
} from '~~/types/account'
import { mapOrderSummary } from '~~/services/adapters/order.adapter'
import { mapProductCard } from '~~/services/adapters/product.adapter'

function finiteNumber(value: unknown, fallback = 0): number {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function unwrapData(raw: any): any {
  if (raw && typeof raw === 'object' && 'data' in raw) return raw.data
  return raw
}

function displayName(data: any): string {
  const userName = String(data?.userName ?? '').trim()
  if (userName) return userName

  const fullName = [data?.firstName, data?.lastName]
    .map(value => String(value ?? '').trim())
    .filter(Boolean)
    .join(' ')
  if (fullName) return fullName

  return String(data?.email ?? '')
}

export function mapAccountProfile(raw: any): AccountProfile {
  const data = unwrapData(raw)

  return {
    id: String(data?.id ?? ''),
    email: String(data?.email ?? ''),
    firstName: String(data?.firstName ?? ''),
    lastName: String(data?.lastName ?? ''),
    userName: String(data?.userName ?? ''),
    displayName: displayName(data),
    photo: String(data?.photo ?? ''),
    company: String(data?.company ?? ''),
    tel: String(data?.tel ?? ''),
    countryRegion: String(data?.countryRegion ?? ''),
    countryRegionCode: String(data?.countryRegionCode ?? ''),
    province: String(data?.province ?? ''),
    provinceCode: String(data?.provinceCode ?? ''),
    city: String(data?.city ?? ''),
    address1: String(data?.address1 ?? ''),
    address2: String(data?.address2 ?? ''),
    zip: String(data?.zip ?? ''),
    birthday: String(data?.birthday ?? ''),
    gender: finiteNumber(data?.gender),
    acceptsMarketing: Boolean(data?.acceptsMarketing),
    totalSpent: finiteNumber(data?.totalSpent),
    totalOrders: finiteNumber(data?.totalOrders),
  }
}

export function mapAccountAddress(raw: any): AccountAddress {
  return {
    id: String(raw?.id ?? ''),
    customerId: String(raw?.customerId ?? ''),
    countryRegion: String(raw?.countryRegion ?? ''),
    firstName: String(raw?.firstName ?? ''),
    lastName: String(raw?.lastName ?? ''),
    address: String(raw?.address ?? ''),
    address2: String(raw?.location ?? raw?.address2 ?? ''),
    city: String(raw?.city ?? ''),
    state: String(raw?.state ?? ''),
    zipCode: String(raw?.zipCode ?? ''),
    phone: String(raw?.phone ?? ''),
    isDefault: Boolean(raw?.isDefault),
    type: finiteNumber(raw?.type),
    createdAt: String(raw?.createDate ?? raw?.createdAt ?? ''),
  }
}

export function mapAccountAddresses(raw: any): AccountAddress[] {
  const data = unwrapData(raw)
  const addresses = Array.isArray(data) ? data : []
  return addresses.filter(Boolean).map(mapAccountAddress)
}

export function mapMemberHome(raw: any): AccountHome {
  const data = unwrapData(raw)
  const groups = Array.isArray(data?.recentOrders) ? data.recentOrders : []
  const products = Array.isArray(data?.products) ? data.products : []

  return {
    days: finiteNumber(data?.days),
    orderGroups: groups.filter(Boolean).map((group: any) => ({
      state: finiteNumber(group?.orderState),
      count: finiteNumber(group?.orderCount),
      orders: (Array.isArray(group?.orders) ? group.orders : []).filter(Boolean).map(mapOrderSummary),
    })),
    savedProducts: products.filter(Boolean).map(mapProductCard),
  }
}

export function mapSavedItems(raw: any): PaginatedResult<SavedItem> {
  const data = unwrapData(raw)
  const collectVMs = Array.isArray(data?.collectVMs) ? data.collectVMs : []

  return {
    items: collectVMs.filter(Boolean).map((item: any) => ({
      id: String(item?.id ?? ''),
      targetId: String(item?.targetId ?? ''),
      type: finiteNumber(item?.type),
      product: mapProductCard(item?.product),
      createdAt: String(item?.createDate ?? item?.createdAt ?? ''),
    })),
    pageCount: finiteNumber(data?.pageCount),
    totalCount: finiteNumber(data?.totalCount),
  }
}
