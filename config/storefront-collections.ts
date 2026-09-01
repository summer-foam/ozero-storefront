import type { Category } from '../types/category'

interface StorefrontCollectionDefinition {
  slug: string
  title: string
  description: string
  /** Existing fixture category keys grouped under this storefront collection. */
  mockCategoryKeys: readonly string[]
}

const ALL_MOCK_CATEGORY_KEYS = ['winter-gloves', 'sport', 'accessories', 'work'] as const

/**
 * User-facing collection routes that may not be returned by the backend category
 * tree. Backend categories always win; these entries keep deliberate marketing
 * routes valid and give the local mock layer an explicit grouping contract.
 */
export const STOREFRONT_COLLECTIONS = [
  {
    slug: 'women',
    title: 'Women',
    description: 'Shop OZERO gloves and cold-weather accessories for women.',
    mockCategoryKeys: ALL_MOCK_CATEGORY_KEYS,
  },
  {
    slug: 'men',
    title: 'Men',
    description: 'Shop OZERO gloves and cold-weather accessories for men.',
    mockCategoryKeys: ALL_MOCK_CATEGORY_KEYS,
  },
  {
    slug: 'beanie-scarf',
    title: 'Beanie & Scarf',
    description: 'Explore cold-weather beanies, scarves and accessories.',
    mockCategoryKeys: [],
  },
  {
    slug: 'sport',
    title: 'Sport & Training',
    description: 'Performance gloves for training, running and outdoor movement.',
    mockCategoryKeys: ['sport'],
  },
  {
    slug: 'work',
    title: 'Work',
    description: 'Durable gloves designed for grip, protection and daily work.',
    mockCategoryKeys: ['work'],
  },
  {
    slug: 'sale',
    title: 'Sale',
    description: 'Explore current OZERO offers and reduced-price products.',
    mockCategoryKeys: [],
  },
  {
    slug: 'winter-gloves',
    title: 'Winter Gloves',
    description: 'Warm gloves for cold weather and winter activity.',
    mockCategoryKeys: ['winter-gloves'],
  },
  {
    slug: 'accessories',
    title: 'Accessories',
    description: 'Cold-weather accessories for everyday comfort.',
    mockCategoryKeys: ['accessories'],
  },
  {
    slug: 'ski-gloves',
    title: 'Ski Gloves',
    description: 'Insulated gloves for skiing and cold mountain conditions.',
    mockCategoryKeys: ['winter-gloves'],
  },
] as const satisfies readonly StorefrontCollectionDefinition[]

const storefrontCollectionsBySlug: ReadonlyMap<string, StorefrontCollectionDefinition> = new Map(
  STOREFRONT_COLLECTIONS.map(collection => [collection.slug, collection] as const),
)

export function resolveStorefrontCollection(slug: string): Category | null {
  const definition = storefrontCollectionsBySlug.get(slug)
  if (!definition) return null

  return {
    id: `storefront-${definition.slug}`,
    slug: definition.slug,
    title: definition.title,
    description: definition.description,
  }
}

export function getMockCollectionCategoryKeys(slug: string): readonly string[] | undefined {
  return storefrontCollectionsBySlug.get(slug)?.mockCategoryKeys
}
