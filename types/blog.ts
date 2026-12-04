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

export type BlogCategory = 'buying-guides' | 'care' | 'stories'
export interface BlogQuery { category?: BlogCategory; after?: string; before?: string }
export interface BlogNode { tag: string; text?: string; attrs?: Record<string, string>; children?: BlogNode[] }
export interface BlogRelatedProductPrice {
  amount: number
  currencyCode: string
  hasRange?: boolean
}
export interface BlogRelatedProduct {
  id: string
  slug: string
  title: string
  image?: string
  price?: BlogRelatedProductPrice
}
export interface JournalPost extends BlogPostSummary {
  excerpt: string
  category: BlogCategory
  author: string
  publishedAt: string
  imageAlt: string
  seo: { title: string; description: string }
  body: BlogNode[]
  contents: Array<{ id: string; title: string }>
  readingMinutes: number
  products: BlogRelatedProduct[]
}
export interface BlogPage {
  posts: BlogPostSummary[]
  pageInfo: { hasNextPage: boolean; hasPreviousPage: boolean; startCursor: string | null; endCursor: string | null }
}
