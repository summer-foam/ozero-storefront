export interface BlogPostSummary {
  id: string
  slug: string
  title: string
  tag?: string
  publishedAt?: string
  coverImage?: string
}

export interface BlogPost extends BlogPostSummary {
  content: string
}
