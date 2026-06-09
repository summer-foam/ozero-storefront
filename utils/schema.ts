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
}

export function buildProductSchema(input: ProductSchemaInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    ...compactObject({
      name: input.name,
      image: input.image || undefined,
      description: input.description || undefined,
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
