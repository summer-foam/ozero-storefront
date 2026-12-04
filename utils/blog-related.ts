import type { BlogPostSummary } from '~~/types/blog'

/** Both lists arrive in descending publication order from the Blog API. */
export function selectRelatedArticles(
  currentSlug: string,
  sameCategoryPosts: readonly BlogPostSummary[] | null | undefined,
  fallbackPosts?: readonly BlogPostSummary[] | null,
  limit = 3,
): BlogPostSummary[] {
  const max = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 0
  if (max === 0) return []

  const related: BlogPostSummary[] = []
  const seen = new Set([currentSlug])

  for (const posts of [sameCategoryPosts, fallbackPosts]) {
    for (const post of posts ?? []) {
      if (related.length >= max) return related
      if (seen.has(post.slug)) continue
      seen.add(post.slug)
      related.push(post)
    }
  }

  return related
}
