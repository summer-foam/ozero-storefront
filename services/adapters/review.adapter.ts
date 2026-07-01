import type { ProductRating } from '~~/types/product'
import type {
  ProductFitSignal,
  ProductReview,
  ProductReviewAttachment,
  ProductReviewAttachmentType,
  ProductReviewDistribution,
  ProductReviewHighlights,
  ProductReviewsPage,
} from '~~/types/review'

export interface RawReviewAttachVM {
  productReviewId?: number | string
  fileUrl?: string | null
  fileType?: string | null
}

export interface RawReviewResponse {
  id?: number | string
  productId?: number | string
  productKey?: string | null
  title?: string | null
  details?: string | null
  contactName?: string | null
  country?: string | null
  isBuy?: boolean | number | null
  status?: number
  ratings?: number | string | null
  praise?: number | string | null
  fileUrl?: string | null
  fileUrls?: RawReviewAttachVM[] | null
  createDate?: string | null
  rowNumber?: number
}

export interface RawProductReviewsResponse {
  avgRatings?: string | number | null
  avgStarsNum?: string | number | null
  fiveStars?: string | number | null
  fiveStarsNum?: string | number | null
  fourStars?: string | number | null
  fourStarsNum?: string | number | null
  threeStars?: string | number | null
  threeStarsNum?: string | number | null
  twoStars?: string | number | null
  twoStarsNum?: string | number | null
  oneStars?: string | number | null
  oneStarsNum?: string | number | null
  reviewCount?: string | number | null
  reviewAnnexes?: RawReviewResponse[] | null
  reviewResponses?: RawReviewResponse[] | null
  pageCount?: string | number | null
  totalCount?: string | number | null
}

export interface MapProductReviewsPageOptions {
  pageIndex?: number
  pageSize?: number
}

const STAR_FIELDS = [
  { stars: 5, percentage: 'fiveStars', count: 'fiveStarsNum' },
  { stars: 4, percentage: 'fourStars', count: 'fourStarsNum' },
  { stars: 3, percentage: 'threeStars', count: 'threeStarsNum' },
  { stars: 2, percentage: 'twoStars', count: 'twoStarsNum' },
  { stars: 1, percentage: 'oneStars', count: 'oneStarsNum' },
] as const

const THEME_PATTERNS: Array<{ label: string, patterns: RegExp[] }> = [
  { label: 'comfort', patterns: [/\bcomfort(?:able)?\b/i, /\bsoft\b/i] },
  { label: 'touchscreen use', patterns: [/\btouch\s*screen\b/i, /\btouchscreen\b/i, /\bphone\b/i] },
  { label: 'grip', patterns: [/\bgrip\b/i, /\bgrippy\b/i, /\bsecure\b/i] },
  { label: 'warmth', patterns: [/\bwarm(?:th)?\b/i, /\binsulat(?:ed|ion)\b/i, /\bthermal\b/i] },
  { label: 'weather protection', patterns: [/\bwaterproof\b/i, /\bwater[- ]?resistant\b/i, /\bwindproof\b/i, /\brain\b/i] },
  { label: 'quality', patterns: [/\bdurable\b/i, /\bquality\b/i, /\bwell made\b/i] },
]

function toNumber(value: unknown, fallback = 0): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function normalizeText(value: unknown): string {
  return String(value ?? '').trim()
}

function normalizeRating(raw?: RawProductReviewsResponse): ProductRating | undefined {
  const count = toNumber(raw?.reviewCount ?? raw?.totalCount, 0)
  const average = toNumber(raw?.avgStarsNum ?? raw?.avgRatings, 0)
  if (count <= 0 || average <= 0) return undefined
  return { average, count }
}

function mapDistribution(raw?: RawProductReviewsResponse): ProductReviewDistribution[] {
  return STAR_FIELDS.map(field => ({
    stars: field.stars,
    percentage: clamp(toNumber(raw?.[field.percentage], 0), 0, 100),
    count: Math.max(0, toNumber(raw?.[field.count], 0)),
  }))
}

function inferAttachmentType(url: string, fileType?: string | null): ProductReviewAttachmentType {
  const normalizedType = normalizeText(fileType).toLowerCase()
  if (normalizedType.includes('video')) return 'video'
  if (normalizedType.includes('img') || normalizedType.includes('image')) return 'image'
  if (/\.(mp4|mov|webm|m4v)(\?|$)/i.test(url)) return 'video'
  if (/\.(jpg|jpeg|png|webp|gif|avif)(\?|$)/i.test(url)) return 'image'
  return 'file'
}

function mapReviewMedia(raw?: RawReviewResponse): ProductReviewAttachment[] {
  const media = new Map<string, ProductReviewAttachment>()
  const rootUrl = normalizeText(raw?.fileUrl)
  if (rootUrl) media.set(rootUrl, { url: rootUrl, type: inferAttachmentType(rootUrl) })

  for (const item of raw?.fileUrls ?? []) {
    const url = normalizeText(item?.fileUrl)
    if (!url) continue
    media.set(url, { url, type: inferAttachmentType(url, item?.fileType) })
  }

  return [...media.values()]
}

function mapReview(raw?: RawReviewResponse): ProductReview {
  return {
    id: normalizeText(raw?.id),
    productId: normalizeText(raw?.productId),
    title: normalizeText(raw?.title),
    body: normalizeText(raw?.details),
    author: normalizeText(raw?.contactName) || 'Anonymous',
    country: normalizeText(raw?.country) || undefined,
    verifiedBuyer: Boolean(raw?.isBuy),
    rating: clamp(Math.round(toNumber(raw?.ratings, 0)), 0, 5),
    helpfulCount: Math.max(0, toNumber(raw?.praise, 0)),
    media: mapReviewMedia(raw),
    createdAt: normalizeText(raw?.createDate),
  }
}

function formatList(items: string[]): string {
  if (items.length === 0) return ''
  if (items.length === 1) return items[0] ?? ''
  if (items.length === 2) return `${items[0]} and ${items[1]}`
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`
}

function buildFitSignal(reviews: ProductReview[]): ProductFitSignal | undefined {
  let smallCount = 0
  let trueCount = 0
  let largeCount = 0

  for (const review of reviews) {
    const text = `${review.title} ${review.body}`.toLowerCase()
    if (/\b(runs?|run|ran)\s+(small|tight|snug)\b/.test(text)
      || /\b(size|sizing)\s+up\b/.test(text)
      || /\btoo\s+(small|tight|snug)\b/.test(text)
      || /\bslim\b/.test(text)) {
      smallCount += 1
      continue
    }
    if (/\b(runs?|run|ran)\s+(large|big)\b/.test(text)
      || /\b(size|sizing)\s+down\b/.test(text)
      || /\btoo\s+(large|big|loose)\b/.test(text)
      || /\bloose\b/.test(text)) {
      largeCount += 1
      continue
    }
    if (/\btrue\s+to\s+size\b/.test(text)
      || /\bfit(?:s)?\s+(is\s+)?perfect\b/.test(text)
      || /\bfit(?:s)?\s+well\b/.test(text)
      || /\bgood\s+fit\b/.test(text)) {
      trueCount += 1
    }
  }

  const sampleSize = smallCount + trueCount + largeCount
  if (sampleSize < 2) return undefined

  const value = ((smallCount * 1) + (trueCount * 3) + (largeCount * 5)) / sampleSize
  const label = value < 2.4 ? 'Runs small' : value > 3.6 ? 'Runs large' : 'True to size'

  return {
    label,
    value,
    sampleSize,
    smallCount,
    trueCount,
    largeCount,
  }
}

function collectThemes(reviews: ProductReview[]): string[] {
  return THEME_PATTERNS
    .filter(theme => reviews.some(review => theme.patterns.some(pattern => pattern.test(`${review.title} ${review.body}`))))
    .map(theme => theme.label)
    .slice(0, 3)
}

export function buildProductReviewHighlights(
  reviews: ProductReview[],
  rating?: ProductRating,
  distribution: ProductReviewDistribution[] = [],
): ProductReviewHighlights {
  if (!reviews.length) {
    return {
      summary: 'No customer review highlights are available yet.',
      generatedFromReviews: false,
      themes: [],
    }
  }

  const themes = collectThemes(reviews)
  const fit = buildFitSignal(reviews)
  const topBucket = distribution.find(bucket => bucket.count > 0)
  const ratingSentence = rating
    ? `The average rating is ${rating.average.toFixed(1)} out of 5 across ${rating.count} ${rating.count === 1 ? 'review' : 'reviews'}`
    : `This summary is based on ${reviews.length} loaded ${reviews.length === 1 ? 'review' : 'reviews'}`
  const themeSentence = themes.length
    ? `Customers most often mention ${formatList(themes)}.`
    : 'Customers left written feedback about this product.'
  const distributionSentence = topBucket
    ? ` ${topBucket.percentage.toFixed(topBucket.percentage % 1 === 0 ? 0 : 1)}% of reviewers gave it ${topBucket.stars} stars.`
    : ''

  return {
    summary: `${themeSentence} ${ratingSentence}.${distributionSentence}`.trim(),
    generatedFromReviews: true,
    themes,
    fit,
  }
}

export function mapProductReviewsPage(
  raw?: RawProductReviewsResponse,
  options: MapProductReviewsPageOptions = {},
): ProductReviewsPage {
  const reviewSource = raw?.reviewResponses?.length ? raw.reviewResponses : raw?.reviewAnnexes ?? []
  const reviews = reviewSource.map(mapReview)
  const rating = normalizeRating(raw)
  const distribution = mapDistribution(raw)
  const pageIndex = Math.max(0, toNumber(options.pageIndex, 0))
  const pageSize = Math.max(0, toNumber(options.pageSize, 0))
  const pageCount = Math.max(0, toNumber(raw?.pageCount, 0))
  const totalCount = Math.max(0, toNumber(raw?.totalCount ?? raw?.reviewCount, reviews.length))
  const reviewCount = Math.max(0, toNumber(raw?.reviewCount ?? raw?.totalCount, totalCount))
  const loadedThroughCurrentPage = pageSize > 0 ? (pageIndex + 1) * pageSize : reviews.length

  return {
    rating,
    distribution,
    reviews,
    highlights: buildProductReviewHighlights(reviews, rating, distribution),
    pageIndex,
    pageSize,
    pageCount,
    totalCount,
    reviewCount,
    hasMore: pageCount > 0 ? pageIndex + 1 < pageCount : loadedThroughCurrentPage < totalCount,
  }
}
