import type { OrderSummary } from '~~/types/order'
import type { ProductCard } from '~~/types/product'

export interface PaginatedResult<T> {
  items: T[]
  pageCount: number
  totalCount: number
}

export interface AccountProfile {
  id: string
  email: string
  firstName: string
  lastName: string
  userName: string
  displayName: string
  photo: string
  company: string
  tel: string
  countryRegion: string
  countryRegionCode: string
  province: string
  provinceCode: string
  city: string
  address1: string
  address2: string
  zip: string
  birthday: string
  gender: number
  acceptsMarketing: boolean
  totalSpent: number
  totalOrders: number
}

export interface AccountAddress {
  id: string
  customerId: string
  countryRegion: string
  firstName: string
  lastName: string
  address: string
  address2: string
  city: string
  state: string
  zipCode: string
  phone: string
  isDefault: boolean
  type: number
  createdAt: string
}

export interface AccountOrderGroup {
  state: number
  count: number
  orders: OrderSummary[]
}

export interface AccountHome {
  days: number
  orderGroups: AccountOrderGroup[]
  savedProducts: ProductCard[]
}

export type AccountOrderSummary = OrderSummary

export interface SavedItem {
  id: string
  targetId: string
  type: number
  product: ProductCard
  createdAt: string
}
