import type { ProductCard } from './product'

export interface BrowsingHistoryEntry { productId: string; visitedAt: number }
export type BrowsingHistoryChange = { action: 'visit' | 'remove'; productId: string } | { action: 'clear' }
export interface BrowsingHistoryItem extends BrowsingHistoryEntry { product: ProductCard | null }
export interface BrowsingHistoryPage { items: BrowsingHistoryItem[] }
