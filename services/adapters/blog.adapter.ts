import type { BlogPost, BlogPostSummary } from '~~/types/blog'

export function mapBlogPostSummary(raw: any): BlogPostSummary {
  return {
    id: String(raw?.id ?? ''),
    slug: String(raw?.keyName ?? raw?.slug ?? raw?.id ?? ''),
    title: String(raw?.title ?? raw?.name ?? '')
  }
}

export function mapBlogPost(raw: any): BlogPost {
  return {
    ...mapBlogPostSummary(raw),
    content: String(raw?.content ?? raw?.details ?? '')
  }
}
