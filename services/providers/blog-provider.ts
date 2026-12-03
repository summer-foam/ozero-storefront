import type { BlogPage, BlogQuery, JournalPost } from '~~/types/blog'

export interface BlogProvider {
  getPosts(params: BlogQuery): Promise<BlogPage>
  getPostDetail(slug: string): Promise<JournalPost>
}
