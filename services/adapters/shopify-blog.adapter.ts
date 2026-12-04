import sanitizeHtml from 'sanitize-html'
import { parseFragment, type DefaultTreeAdapterMap } from 'parse5'
import type { BlogCategory, BlogNode, BlogRelatedProductPrice, JournalPost } from '~~/types/blog'
import { VIP_PRIVATE_PRODUCT_HANDLES } from '~~/config/vip-campaign'
import { isSafeBlogAnchor } from '~~/utils/blog-anchor'

interface ShopifyRelatedProductMoney {
  amount?: unknown
  currencyCode?: unknown
}

interface ShopifyRelatedProduct {
  id: string
  handle: string
  title: string
  featuredImage?: { url: string } | null
  priceRange?: {
    minVariantPrice?: ShopifyRelatedProductMoney | null
    maxVariantPrice?: ShopifyRelatedProductMoney | null
  } | null
}

export interface ShopifyArticle {
  id: string; handle: string; title: string; contentHtml: string; excerpt?: string | null
  publishedAt: string; tags: string[]; authorV2?: { name: string } | null
  image?: { url: string; altText?: string | null } | null
  seo?: { title?: string | null; description?: string | null } | null
  relatedProducts?: { references?: { nodes: ShopifyRelatedProduct[] } } | null
}
export const BLOG_CATEGORIES: BlogCategory[] = ['buying-guides', 'care', 'stories']
const MAX_CONTENT_HTML_BYTES = 1024 * 1024
export function assertShopifyArticle(raw: unknown): asserts raw is ShopifyArticle {
  if (!raw || typeof raw !== 'object') throw new Error('Invalid blog article response')
  const item = raw as Record<string, unknown>
  if (['id', 'handle', 'title', 'contentHtml', 'publishedAt'].some(key => typeof item[key] !== 'string')
    || !Array.isArray(item.tags) || item.tags.some(tag => typeof tag !== 'string')) throw new Error('Invalid blog article response')
  const html = item.contentHtml as string
  // Reject before sanitizing/parsing; UTF-8 bytes also bound non-ASCII content.
  if (html.length > MAX_CONTENT_HTML_BYTES || new TextEncoder().encode(html).byteLength > MAX_CONTENT_HTML_BYTES) throw new Error('Blog article content exceeds size limit')
  if (!(item.id as string).trim() || !(item.title as string).trim() || !/^[a-z0-9][a-z0-9-]{0,199}$/i.test(item.handle as string)
    || !Number.isFinite(Date.parse(item.publishedAt as string))) throw new Error('Invalid blog article response')
  for (const key of ['excerpt'] as const) if (item[key] != null && typeof item[key] !== 'string') throw new Error('Invalid blog article response')
  for (const [key, fields] of Object.entries({ authorV2: ['name'], image: ['url', 'altText'], seo: ['title', 'description'] })) {
    const value = item[key]
    if (value == null) continue
    if (typeof value !== 'object' || Array.isArray(value) || fields.some(field => (value as Record<string, unknown>)[field] != null && typeof (value as Record<string, unknown>)[field] !== 'string')) throw new Error('Invalid blog article response')
  }
}
export function blogLink(input: string, hosts: string[], blogHandle: string): string {
  if (input.startsWith('#')) return input
  try {
    const url = new URL(input, 'https://storefront.invalid')
    if (!['https:', 'http:', 'mailto:', 'tel:'].includes(url.protocol) || url.username || url.password) return ''
    if (url.hostname === 'storefront.invalid' || hosts.includes(url.hostname)) {
      let path = url.pathname.replace(/^\/(?:en|ja|ko)(?=\/)/, '')
      path = path.replace(/^\/products\//, '/product/')
      const prefix = `/blogs/${blogHandle}`
      if (path === prefix) path = '/blog'
      else if (path.startsWith(`${prefix}/`)) path = `/blog/${path.slice(prefix.length + 1)}`
      return `${path}${url.search}${url.hash}`
    }
    return url.href
  } catch { return '' }
}
function imageUrl(value: string | undefined): string | undefined {
  try { const url = new URL(value ?? ''); return url.protocol === 'https:' && url.hostname === 'cdn.shopify.com' ? url.href : undefined } catch { return undefined }
}
type Node = DefaultTreeAdapterMap['node']
const textOf = (node: Node): string => 'value' in node ? node.value : 'childNodes' in node ? node.childNodes.map(textOf).join(' ') : ''

export function mapShopifyArticle(raw: ShopifyArticle, hosts: string[] = [], blogHandle = 'journal', now = Date.now()): JournalPost | null {
  assertShopifyArticle(raw)
  if (!raw?.id || !raw.title?.trim() || !/^[a-z0-9][a-z0-9-]*$/i.test(raw.handle) || !Number.isFinite(Date.parse(raw.publishedAt)) || Date.parse(raw.publishedAt) > now) return null
  const clean = sanitizeHtml(raw.contentHtml, {
    allowedTags: ['p', 'div', 'span', 'h2', 'h3', 'h4', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'caption', 'img', 'figure', 'figcaption', 'sup', 'sub'],
    allowedAttributes: { '*': ['id'], a: ['href', 'title', 'name'], img: ['src', 'alt', 'width', 'height'], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan'], ol: ['start'] },
    allowedSchemes: ['https', 'http', 'mailto', 'tel'], allowProtocolRelative: false, transformTags: { h1: 'h2' },
  })
  const root = parseFragment(clean)
  const text = textOf(root).replace(/\s+/g, ' ').trim()
  if (!text) return null
  const contents: JournalPost['contents'] = []
  const usedIds = new Set<string>()
  const reservedIds = new Set<string>()
  function reserveIds(node: Node) {
    if ('attrs' in node) for (const attr of node.attrs) if (['id', 'name'].includes(attr.name) && isSafeBlogAnchor(attr.value)) reservedIds.add(attr.value)
    if ('childNodes' in node) node.childNodes.forEach(reserveIds)
  }
  reserveIds(root)
  function convert(node: Node): BlogNode | null {
    if ('value' in node) return { tag: '#text', text: node.value }
    if (!('tagName' in node)) return null
    const attrs = Object.fromEntries(node.attrs.map(attr => [attr.name, attr.value]))
    const originalId = isSafeBlogAnchor(attrs.id) ? attrs.id : node.tagName === 'a' && isSafeBlogAnchor(attrs.name) ? attrs.name : undefined
    delete attrs.name
    delete attrs.id
    if (isSafeBlogAnchor(originalId) && !usedIds.has(originalId)) {
      attrs.id = originalId
      usedIds.add(originalId)
    }
    if (node.tagName === 'img') {
      const src = imageUrl(attrs.src)
      if (!src) return null
      attrs.src = src
      if (!/^\d{1,5}$/.test(attrs.width ?? '')) delete attrs.width
      if (!/^\d{1,5}$/.test(attrs.height ?? '')) delete attrs.height
    }
    if (node.tagName === 'a') attrs.href = blogLink(attrs.href ?? '', hosts, blogHandle)
    if (['h2', 'h3'].includes(node.tagName)) {
      if (!attrs.id) {
        let suffix = contents.length + 1
        while (reservedIds.has(`article-section-${suffix}`) || usedIds.has(`article-section-${suffix}`)) suffix++
        attrs.id = `article-section-${suffix}`
        usedIds.add(attrs.id)
      }
      contents.push({ id: attrs.id, title: textOf(node).trim() })
    }
    return { tag: node.tagName, attrs, children: node.childNodes.map(convert).filter((value): value is BlogNode => value !== null) }
  }
  const category = BLOG_CATEGORIES.find(item => raw.tags?.includes(`category:${item}`)) ?? 'stories'
  const excerpt = sanitizeHtml(raw.excerpt || text.slice(0, 180), { allowedTags: [], allowedAttributes: {} })
  return {
    id: raw.id, slug: raw.handle, title: raw.title.trim(), category, tag: category,
    excerpt, publishedAt: raw.publishedAt, author: raw.authorV2?.name?.trim() || 'OZERO',
    coverImage: imageUrl(raw.image?.url), imageAlt: raw.image?.altText || raw.title,
    seo: { title: raw.seo?.title || raw.title, description: raw.seo?.description || excerpt },
    body: root.childNodes.map(convert).filter((value): value is BlogNode => value !== null), contents,
    readingMinutes: Math.max(1, Math.ceil(text.split(/\s+/).length / 220)),
    products: mapRelatedProducts(raw.relatedProducts),
  }
}

function mapRelatedProductMoney(value: ShopifyRelatedProductMoney | null | undefined): BlogRelatedProductPrice | undefined {
  const { amount, currencyCode } = value ?? {}
  if (typeof currencyCode !== 'string' || !/^[A-Z]{3}$/i.test(currencyCode)) return
  let parsedAmount: number
  if (typeof amount === 'string') {
    const decimal = amount.trim()
    if (!/^\d+(?:\.\d+)?$/.test(decimal)) return
    parsedAmount = Number(decimal)
  } else if (typeof amount === 'number') {
    parsedAmount = amount
  } else {
    return
  }
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return
  return { amount: parsedAmount, currencyCode: currencyCode.toUpperCase() }
}

export function mapRelatedProducts(value: ShopifyArticle['relatedProducts']): JournalPost['products'] {
  const nodes = value?.references?.nodes
  if (!Array.isArray(nodes)) return []
  return nodes.filter(item => item && typeof item.id === 'string' && item.id.trim() && typeof item.handle === 'string'
    && /^[a-z0-9][a-z0-9-]*$/i.test(item.handle) && typeof item.title === 'string' && item.title.trim()
    && !VIP_PRIVATE_PRODUCT_HANDLES.some(handle => handle === item.handle.toLowerCase()))
    .slice(0, 4).map((item) => {
      const product = { id: item.id, slug: item.handle, title: item.title, image: imageUrl(item.featuredImage?.url) }
      const min = mapRelatedProductMoney(item.priceRange?.minVariantPrice)
      if (!min) return product

      const max = mapRelatedProductMoney(item.priceRange?.maxVariantPrice)
      const hasRange = max?.currencyCode === min.currencyCode && max.amount > min.amount
      return { ...product, price: { ...min, hasRange } }
    })
}
