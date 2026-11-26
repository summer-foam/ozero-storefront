export interface BlogPostSummary {
  id: string
  slug: string
  title: string
  tag?: string
  tags?: string[]
  excerpt?: string
  publishedAt?: string
  publishedIso?: string
  coverImage?: string
  coverAlt?: string
  author?: string
  blogHandle?: string
  blogTitle?: string
}

export interface BlogPost extends BlogPostSummary {
  content: string
  seoTitle?: string
  seoDescription?: string
}
