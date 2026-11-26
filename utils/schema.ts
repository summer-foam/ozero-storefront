export function compactObject<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined && item !== null))
}

interface ProductSchemaInput {
  name: string
  image: string
  description: string
  price: number
  currency: string
  availability: string
  url: string
  brand?: string
  sku?: string
  /** Drives the AggregateRating node — enables star ratings in Google results. */
  rating?: { average: number; count: number }
}

export function buildProductSchema(input: ProductSchemaInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    ...compactObject({
      name: input.name,
      image: input.image || undefined,
      description: input.description || undefined,
      sku: input.sku || undefined,
      brand: input.brand ? { '@type': 'Brand', name: input.brand } : undefined,
      // Only emit a rating node when there are real reviews; an empty/zero-count
      // AggregateRating is a Google rich-results error.
      aggregateRating: input.rating && input.rating.count > 0
        ? {
            '@type': 'AggregateRating',
            ratingValue: input.rating.average,
            reviewCount: input.rating.count,
          }
        : undefined,
    }),
    offers: compactObject({
      '@type': 'Offer',
      price: input.price,
      priceCurrency: input.currency,
      availability: input.availability,
      url: input.url || undefined,
    }),
  }
}

interface BreadcrumbItem {
  name: string
  url?: string
}

export function buildBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => compactObject({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}

interface FAQSchemaItem {
  question: string
  answer: string
}

export function buildFAQPageSchema(items: FAQSchemaItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(item => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  }
}

interface ArticleSchemaInput {
  headline: string
  description?: string
  image?: string
  datePublished?: string
  authorName?: string
  publisherName?: string
  url: string
}

export function buildArticleSchema(input: ArticleSchemaInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    ...compactObject({
      headline: input.headline,
      description: input.description || undefined,
      image: input.image || undefined,
      datePublished: input.datePublished || undefined,
      author: input.authorName ? { '@type': 'Person', name: input.authorName } : undefined,
      publisher: input.publisherName ? { '@type': 'Organization', name: input.publisherName } : undefined,
      mainEntityOfPage: input.url ? { '@type': 'WebPage', '@id': input.url } : undefined,
      url: input.url || undefined,
    }),
  }
}
