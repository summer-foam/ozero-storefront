import type { BlogProvider } from '~~/services/providers/blog-provider'
import type { BlogPage, JournalPost } from '~~/types/blog'

export const shopifyBlogProvider: BlogProvider = {
  getPosts: query => $fetch<BlogPage>('/api/blog', { query }),
  getPostDetail: slug => $fetch<JournalPost>(`/api/blog/${encodeURIComponent(slug)}`),
}
