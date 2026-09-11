import type { ProductCard } from './product'
import type { AuthUser } from './auth'

export interface CustomerSessionView { user: AuthUser | null; sessionKey: string | null }
export interface WishlistChange { action: 'add' | 'remove' | 'merge'; productIds: string[] }
export interface WishlistView { productIds: string[] }
export interface WishlistProducts { products: ProductCard[]; unavailableIds: string[] }
