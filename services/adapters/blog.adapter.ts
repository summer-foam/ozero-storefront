import type { BlogPost, BlogPostSummary } from '~~/types/blog'

interface BlogPostPayload {
  id?: unknown
  keyName?: unknown
  slug?: unknown
  title?: unknown
  name?: unknown
  content?: unknown
  details?: unknown
}

function record(value: unknown): BlogPostPayload | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as BlogPostPayload
    : undefined
}

export function mapBlogPostSummary(value: unknown): BlogPostSummary {
  const raw = record(value)
  return {
    id: String(raw?.id ?? ''),
    slug: String(raw?.keyName ?? raw?.slug ?? raw?.id ?? ''),
    title: String(raw?.title ?? raw?.name ?? '')
  }
}

export function mapBlogPost(value: unknown): BlogPost {
  const raw = record(value)
  return {
    ...mapBlogPostSummary(raw),
    content: String(raw?.content ?? raw?.details ?? '')
  }
}
