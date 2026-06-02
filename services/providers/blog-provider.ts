import type { BlogPost, BlogPostSummary } from '~~/types/blog'

export interface BlogProvider {
  getPosts(params: Record<string, unknown>): Promise<BlogPostSummary[]>
  getPostDetail(slug: string): Promise<BlogPost>
}
