import { mapBlogPostSummary } from '~~/services/adapters/blog.adapter'
import { mapProductCard, type RawProduct } from '~~/services/adapters/product.adapter'
import type { SearchDiscovery, SearchResult } from '~~/types/search'

type UnknownRecord = Record<string, unknown>

export class InvalidSearchResponseError extends Error {
  constructor() {
    super('The search service returned an invalid response.')
    this.name = 'InvalidSearchResponseError'
  }
}

function record(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as UnknownRecord
    : null
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function count(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.max(0, Math.trunc(parsed)) : 0
}

function uniqueProducts(values: unknown[]) {
  const seen = new Set<string>()
  return values.map(value => mapProductCard(value as RawProduct)).filter((product, index) => {
    const key = product.id ? `id:${product.id}` : product.slug ? `slug:${product.slug}` : `index:${index}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function mapSearchDiscovery(raw: unknown): SearchDiscovery {
  const source = record(raw)
  const seenWords = new Set<string>()
  const words = array(source?.words)
    .filter((value): value is string => typeof value === 'string')
    .map(word => word.trim())
    .filter((word) => {
      const key = word.toLowerCase()
      if (!word || seenWords.has(key)) return false
      seenWords.add(key)
      return true
    })
  return { words, products: uniqueProducts(array(source?.products)) }
}

export function mapSearchResult(raw: unknown): SearchResult {
  const source = record(raw)
  const productPage = record(source?.models)
  if (!productPage || (!Array.isArray(productPage.productModels) && !Array.isArray(productPage.models))) {
    throw new InvalidSearchResponseError()
  }

  const blogPage = record(source?.blogModels)
  const blogPosts = array(blogPage?.models)
    .filter((value) => {
      const item = record(value)
      return typeof item?.title === 'string' && item.title.trim().length > 0
    })
    .map(mapBlogPostSummary)

  return {
    products: uniqueProducts([...array(productPage.productModels), ...array(productPage.models)]),
    blogPosts,
    totalCount: count(productPage.totalCount),
    pageCount: count(productPage.pageCount),
    ...(typeof source?.eventId === 'string' && source.eventId ? { eventId: source.eventId } : {}),
  }
}
