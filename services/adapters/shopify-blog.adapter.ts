import sanitizeHtml from 'sanitize-html'
import type { BlogPost, BlogPostSummary } from '~~/types/blog'

export interface ShopifyArticleNode {
  id?: string | null
  handle?: string | null
  title?: string | null
  excerpt?: string | null
  contentHtml?: string | null
  publishedAt?: string | null
  tags?: string[] | null
  image?: {
    url?: string | null
    altText?: string | null
  } | null
  authorV2?: {
    name?: string | null
  } | null
  blog?: {
    handle?: string | null
    title?: string | null
  } | null
  seo?: {
    title?: string | null
    description?: string | null
  } | null
}

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    'p', 'br', 'hr',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'ul', 'ol', 'li',
    'blockquote', 'pre', 'code',
    'strong', 'b', 'em', 'i', 'u', 's', 'span',
    'a', 'img', 'figure', 'figcaption',
    'table', 'thead', 'tbody', 'tr', 'th', 'td',
  ],
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'alt', 'title', 'width', 'height'],
    th: ['colspan', 'rowspan'],
    td: ['colspan', 'rowspan'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesAppliedToAttributes: ['href', 'src'],
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => {
      const href = String(attribs.href ?? '').trim()
      const isExternal = /^https?:\/\//i.test(href)
      return {
        tagName,
        attribs: {
          ...attribs,
          ...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {}),
        },
      }
    },
  },
}

function formatPublishedDate(iso: string | null | undefined, locale = 'en-US'): { label?: string; iso?: string } {
  const raw = String(iso ?? '').trim()
  if (!raw) return {}
  const parsed = new Date(raw)
  if (!Number.isFinite(parsed.getTime())) return {}
  try {
    const label = new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(parsed)
    return { label, iso: parsed.toISOString() }
  }
  catch {
    return { label: parsed.toISOString().slice(0, 10), iso: parsed.toISOString() }
  }
}

export function sanitizeShopifyArticleHtml(html: string | null | undefined): string {
  return sanitizeHtml(String(html ?? ''), SANITIZE_OPTIONS).trim()
}

export function mapShopifyBlogPostSummary(
  node: ShopifyArticleNode | null | undefined,
  locale = 'en-US',
): BlogPostSummary | null {
  const id = String(node?.id ?? '').trim()
  const slug = String(node?.handle ?? '').trim()
  const title = String(node?.title ?? '').trim()
  if (!id || !slug || !title || slug.length > 255 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(slug)) {
    return null
  }
  const tags = (node?.tags ?? []).map(tag => String(tag ?? '').trim()).filter(Boolean)
  const published = formatPublishedDate(node?.publishedAt, locale)
  const coverImage = String(node?.image?.url ?? '').trim() || undefined
  const coverAlt = String(node?.image?.altText ?? '').trim() || undefined
  const excerpt = String(node?.excerpt ?? '').trim() || undefined
  const author = String(node?.authorV2?.name ?? '').trim() || undefined
  const blogHandle = String(node?.blog?.handle ?? '').trim() || undefined
  const blogTitle = String(node?.blog?.title ?? '').trim() || undefined

  return {
    id,
    slug,
    title,
    ...(tags[0] ? { tag: tags[0] } : {}),
    ...(tags.length ? { tags } : {}),
    ...(excerpt ? { excerpt } : {}),
    ...(published.label ? { publishedAt: published.label } : {}),
    ...(published.iso ? { publishedIso: published.iso } : {}),
    ...(coverImage ? { coverImage } : {}),
    ...(coverAlt ? { coverAlt } : {}),
    ...(author ? { author } : {}),
    ...(blogHandle ? { blogHandle } : {}),
    ...(blogTitle ? { blogTitle } : {}),
  }
}

export function mapShopifyBlogPost(
  node: ShopifyArticleNode | null | undefined,
  locale = 'en-US',
): BlogPost | null {
  const summary = mapShopifyBlogPostSummary(node, locale)
  if (!summary) return null
  const seoTitle = String(node?.seo?.title ?? '').trim() || undefined
  const seoDescription = String(node?.seo?.description ?? '').trim() || undefined
  return {
    ...summary,
    content: sanitizeShopifyArticleHtml(node?.contentHtml),
    ...(seoTitle ? { seoTitle } : {}),
    ...(seoDescription ? { seoDescription } : {}),
  }
}
