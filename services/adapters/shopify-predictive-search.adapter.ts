import { VIP_PRIVATE_PRODUCT_HANDLES } from '~~/config/vip-campaign'
import { mapShopifyProductCard, type ShopifyProduct } from '~~/services/adapters/shopify-product.adapter'
import type {
  PredictiveSearchArticle,
  PredictiveSearchCollection,
  PredictiveSearchQuerySuggestion,
  PredictiveSearchResult,
  PredictiveSearchSegment,
} from '~~/types/search'

export interface ShopifyPredictiveQueryPayload {
  text?: string | null
  styledText?: string | null
}

export interface ShopifyPredictiveCollectionPayload {
  id?: string | null
  handle?: string | null
  title?: string | null
  image?: { url?: string | null } | null
}

export interface ShopifyPredictiveArticlePayload {
  id?: string | null
  handle?: string | null
  title?: string | null
  publishedAt?: string | null
  image?: { url?: string | null } | null
  blog?: { handle?: string | null } | null
}

export interface ShopifyPredictiveSearchPayload {
  queries?: ShopifyPredictiveQueryPayload[] | null
  products?: ShopifyProduct[] | null
  collections?: ShopifyPredictiveCollectionPayload[] | null
  articles?: ShopifyPredictiveArticlePayload[] | null
}

const PRIVATE_PRODUCT_HANDLES = new Set<string>(VIP_PRIVATE_PRODUCT_HANDLES)

function decodeBasicEntities(value: string): string {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&#x27;', "'")
}

function stripTags(value: string): string {
  return decodeBasicEntities(value.replace(/<[^>]*>/g, ''))
}

/**
 * Parse Shopify `styledText` (which wraps matched tokens in `<mark>...</mark>`)
 * into safe plain-text segments so templates never rely on `v-html`.
 */
export function parsePredictiveHighlightSegments(
  plainText: string,
  styledText?: string | null,
): PredictiveSearchSegment[] {
  const fallback = plainText.trim()
  if (!fallback) return []
  const raw = typeof styledText === 'string' ? styledText.trim() : ''
  if (!raw || !raw.includes('<mark')) {
    return [{ text: fallback, highlight: false }]
  }

  const segments: PredictiveSearchSegment[] = []
  const tokenPattern = /<mark\b[^>]*>([\s\S]*?)<\/mark>/gi
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tokenPattern.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      const prefix = stripTags(raw.slice(lastIndex, match.index))
      if (prefix) segments.push({ text: prefix, highlight: false })
    }
    const highlighted = stripTags(match[1] ?? '')
    if (highlighted) segments.push({ text: highlighted, highlight: true })
    lastIndex = tokenPattern.lastIndex
  }

  if (lastIndex < raw.length) {
    const suffix = stripTags(raw.slice(lastIndex))
    if (suffix) segments.push({ text: suffix, highlight: false })
  }

  return segments.length ? segments : [{ text: fallback, highlight: false }]
}

function mapQuerySuggestion(raw: ShopifyPredictiveQueryPayload): PredictiveSearchQuerySuggestion | null {
  const text = String(raw.text ?? '').trim()
  if (!text) return null
  return {
    text,
    segments: parsePredictiveHighlightSegments(text, raw.styledText),
  }
}

function mapCollection(raw: ShopifyPredictiveCollectionPayload): PredictiveSearchCollection | null {
  const handle = String(raw.handle ?? '').trim()
  const title = String(raw.title ?? '').trim()
  if (!handle || !title) return null
  return {
    id: String(raw.id ?? handle),
    handle,
    title,
    image: String(raw.image?.url ?? '').trim(),
  }
}

function mapArticle(raw: ShopifyPredictiveArticlePayload, now: number): PredictiveSearchArticle | null {
  const handle = String(raw.handle ?? '').trim()
  const title = String(raw.title ?? '').trim()
  const publishedAt = String(raw.publishedAt ?? '').trim()
  const published = Date.parse(publishedAt)
  if (!/^[a-z0-9][a-z0-9-]{0,199}$/i.test(handle) || !title || !Number.isFinite(published) || published > now) return null
  return {
    id: String(raw.id ?? handle),
    handle,
    title,
    image: String(raw.image?.url ?? '').trim(),
    publishedAt,
  }
}

export function mapShopifyPredictiveSearch(
  query: string,
  payload: ShopifyPredictiveSearchPayload | null | undefined,
  blogHandle?: string,
): PredictiveSearchResult {
  const normalizedQuery = query.trim()
  const seenQueries = new Set<string>()
  const queries: PredictiveSearchQuerySuggestion[] = []
  for (const item of payload?.queries ?? []) {
    const mapped = mapQuerySuggestion(item)
    if (!mapped) continue
    const dedupeKey = mapped.text.toLowerCase()
    if (seenQueries.has(dedupeKey)) continue
    seenQueries.add(dedupeKey)
    queries.push(mapped)
  }

  const products = (payload?.products ?? [])
    .filter((product) => {
      const handle = String(product?.handle ?? '').trim().toLowerCase()
      return Boolean(handle) && !PRIVATE_PRODUCT_HANDLES.has(handle)
    })
    .map(product => mapShopifyProductCard(product))

  const collections = (payload?.collections ?? [])
    .map(mapCollection)
    .filter((item): item is PredictiveSearchCollection => item !== null)

  const now = Date.now()
  const articles = (blogHandle ? payload?.articles ?? [] : [])
    .filter(article => article.blog?.handle === blogHandle)
    .map(article => mapArticle(article, now))
    .filter((item): item is PredictiveSearchArticle => item !== null)

  return {
    query: normalizedQuery,
    queries,
    products,
    collections,
    articles,
  }
}
