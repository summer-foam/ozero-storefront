export interface BlogPostSummary {
  id: string
  slug: string
  title: string
  tag?: string
  publishedAt?: string
}

export interface BlogPost extends BlogPostSummary {
  content: string
}
