// TODO(backend): Replace this catalog with the real product-list/detail APIs in Phase 2.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { mapProductCard, mapProductDetail, type RawProduct } from '~~/services/adapters/product.adapter'
import accountHomeFixture from '~~/services/mocks/account-home.fixture.json'
import accountSavedItemsFixture from '~~/services/mocks/account-saved-items.fixture.json'
import bestSellersFixture from '~~/services/mocks/best-sellers.fixture.json'
import collectionProductsFixture from '~~/services/mocks/collection-products.fixture.json'
import homeFixture from '~~/services/mocks/home.fixture.json'
import newArrivalsFixture from '~~/services/mocks/new-arrivals.fixture.json'
import searchDiscoveryFixture from '~~/services/mocks/search-discovery.fixture.json'
import searchResultsFixture from '~~/services/mocks/search-results.fixture.json'
import productReviewsFixture from '~~/services/mocks/product-reviews.fixture.json'

type MockRawProduct = RawProduct & Record<string, any>

const MOCK_REVIEW_RATINGS = new Map(
  Object.entries(productReviewsFixture as Record<string, any[]>).map(([productId, reviews]) => {
    const ratings = reviews.map(review => Number(review?.ratings)).filter(Number.isFinite)
    const average = ratings.length
      ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
      : 0
    return [productId, {
      avgRatings: average.toFixed(1),
      avgStarsNum: average,
      reviewCount: ratings.length,
    }]
  }),
)

export const MOCK_PRODUCT_SURFACES = [
  'home',
  'bestSellers',
  'newArrivals',
  'collection',
  'searchResults',
  'searchDiscovery',
  'accountHome',
  'accountSaved',
  'related',
] as const

export type MockProductSurface = typeof MOCK_PRODUCT_SURFACES[number]

interface ProductProfile {
  categoryName: string
  categoryKeyName: string
  material: string
  protection: string
  useCase: string
  care: string
  fit: string
  features: Array<{ icon: string; title: string; desc: string }>
}

const UNSPLASH_IMG = (id: string) => `https://images.unsplash.com/${id}?w=900&q=80&fit=crop&auto=format`

const RELATED_PRODUCT_CARDS: MockRawProduct[] = [
  {
    id: 201,
    keyName: 'touchscreen-running-gloves',
    productName: 'Touchscreen Running Gloves',
    coverImage: UNSPLASH_IMG('photo-1511556820780-d912e42b4980'),
    sellingPrice: 320,
    currencyName: 'HKD',
  },
  {
    id: 202,
    keyName: 'insulated-ski-gloves',
    productName: 'Insulated Ski Gloves',
    coverImage: UNSPLASH_IMG('photo-1551698618-1dfe5d97d256'),
    sellingPrice: 580,
    currencyName: 'HKD',
  },
  {
    id: 203,
    keyName: 'liner-gloves',
    productName: 'Liner Gloves',
    coverImage: UNSPLASH_IMG('photo-1576871337622-98d48d1cf531'),
    sellingPrice: 220,
    currencyName: 'HKD',
  },
  {
    id: 204,
    keyName: 'work-grip-gloves',
    productName: 'Work Grip Gloves',
    coverImage: UNSPLASH_IMG('photo-1547949003-9792a18a2601'),
    sellingPrice: 280,
    currencyName: 'HKD',
  },
]

// These pairs describe the same card product. All mock surfaces publish the
// more descriptive slug; the retired slug is deliberately not a PDP alias so
// direct requests receive a real 404 instead of creating another SEO page.
const RETIRED_SLUGS: Record<string, string> = {
  'touchscreen-gloves': 'touchscreen-running-gloves',
  'ski-gloves': 'insulated-ski-gloves',
}

const RAW_SURFACE_PRODUCTS: Record<MockProductSurface, MockRawProduct[]> = {
  home: ((homeFixture as any).homeNewProducts ?? []) as MockRawProduct[],
  bestSellers: bestSellersFixture as MockRawProduct[],
  newArrivals: newArrivalsFixture as MockRawProduct[],
  collection: ((collectionProductsFixture as any).redisProductModels ?? []) as MockRawProduct[],
  searchResults: searchResultsFixture as MockRawProduct[],
  searchDiscovery: ((searchDiscoveryFixture as any).products ?? []) as MockRawProduct[],
  accountHome: ((accountHomeFixture as any).products ?? []) as MockRawProduct[],
  accountSaved: ((accountSavedItemsFixture as any).collectVMs ?? [])
    .map((item: any) => item?.product)
    .filter(Boolean) as MockRawProduct[],
  related: RELATED_PRODUCT_CARDS,
}

function canonicalSlug(slug: string): string {
  return RETIRED_SLUGS[slug] ?? slug
}

function slugPart(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'default'
}

function stableHash(value: string): number {
  let hash = 0
  for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return hash
}

function profileFor(raw: MockRawProduct): ProductProfile {
  const title = String(raw.productName ?? raw.title ?? '').toLowerCase()
  const rawCategory = String(raw.categoryKeyName ?? '').toLowerCase()

  if (/heated/.test(title)) {
    return {
      categoryName: rawCategory === 'work' ? 'Work' : 'Winter Gloves',
      categoryKeyName: rawCategory || 'winter-gloves',
      material: 'a weather-resistant soft shell and low-profile heating layer',
      protection: 'adjustable warmth across the back of the hand',
      useCase: 'long cold shifts, winter travel, and exposed outdoor days',
      care: 'Disconnect the power module and hand wash cold',
      fit: 'Ergonomic articulated fit with room for the heating layer',
      features: [
        { icon: 'i-lucide-flame', title: 'Targeted Heat', desc: 'A low-profile heating zone adds warmth where cold is felt first' },
        { icon: 'i-lucide-battery-charging', title: 'Cold-Day Ready', desc: 'Built for extended time outside in demanding winter conditions' },
        { icon: 'i-lucide-shield', title: 'Weather Shell', desc: 'The outer layer helps cut wind and shrug off light moisture' },
      ],
    }
  }

  if (/work|leather|utility|rider|gripmax|workshield/.test(`${title} ${rawCategory}`)) {
    return {
      categoryName: 'Work',
      categoryKeyName: 'work',
      material: /leather|rider|workshield/.test(title) ? 'supple leather with reinforced wear zones' : 'a flexible work shell with reinforced grip panels',
      protection: 'durable hand coverage without sacrificing tool control',
      useCase: 'yard projects, workshop tasks, handling, and cold-weather jobs',
      care: /leather|rider|workshield/.test(title) ? 'Wipe clean and air dry away from direct heat' : 'Machine wash cold and air dry',
      fit: 'Secure work fit with articulated fingers',
      features: [
        { icon: 'i-lucide-hammer', title: 'Jobsite Durability', desc: 'Reinforced contact zones stand up to repeated handling' },
        { icon: 'i-lucide-grip', title: 'Controlled Grip', desc: 'Palm texture supports confident control of tools and materials' },
        { icon: 'i-lucide-shield-check', title: 'Everyday Protection', desc: 'Flexible coverage helps guard hands through routine work' },
      ],
    }
  }

  if (/ski|snow|mitt|alpine|summit|polar|expedition|glacier|frost|storm|coldfront/.test(`${title} ${rawCategory}`)) {
    return {
      categoryName: 'Winter Gloves',
      categoryKeyName: 'winter-gloves',
      material: 'an abrasion-resistant shell with lofted synthetic insulation',
      protection: 'wind-blocking warmth and dependable snow coverage',
      useCase: 'ski days, snow play, cold hikes, and deep-winter travel',
      care: 'Machine wash cold on gentle cycle and air dry fully',
      fit: /mitt/.test(title) ? 'Relaxed mitten fit for efficient heat retention' : 'Pre-curved winter fit with room to move',
      features: [
        { icon: 'i-lucide-snowflake', title: 'Winter Insulation', desc: 'Lofted fill holds warmth through long sessions in the cold' },
        { icon: 'i-lucide-wind', title: 'Storm Coverage', desc: 'A protective shell helps block wind and blowing snow' },
        { icon: 'i-lucide-mountain-snow', title: 'Alpine Control', desc: 'Shaped fingers and palm grip stay practical around winter gear' },
      ],
    }
  }

  if (/run|running|cycling|trail|training|aero|sport|hiking/.test(`${title} ${rawCategory}`)) {
    return {
      categoryName: 'Sport',
      categoryKeyName: 'sport',
      material: 'a breathable stretch knit with mapped grip texture',
      protection: 'light wind coverage with low-bulk dexterity',
      useCase: 'running, cycling, training, and fast-moving trail sessions',
      care: 'Machine wash cold and air dry',
      fit: 'Close athletic fit that moves with the hand',
      features: [
        { icon: 'i-lucide-gauge', title: 'Made to Move', desc: 'Four-way stretch supports a natural grip at training pace' },
        { icon: 'i-lucide-wind', title: 'Light Wind Cover', desc: 'Low-bulk fabric takes the edge off cool moving air' },
        { icon: 'i-lucide-grip', title: 'Mapped Grip', desc: 'Strategic palm texture adds control without extra weight' },
      ],
    }
  }

  if (/liner|merino|knit|daybreak/.test(`${title} ${rawCategory}`)) {
    return {
      categoryName: rawCategory === 'winter-gloves' ? 'Winter Gloves' : 'Accessories',
      categoryKeyName: rawCategory || 'accessories',
      material: /merino/.test(title) ? 'a soft merino-blend knit' : 'a soft, breathable thermal knit',
      protection: 'lightweight warmth with easy layering versatility',
      useCase: 'daily errands, cool-weather walks, and layering under shell gloves',
      care: /merino/.test(title) ? 'Hand wash cold with wool-safe detergent and dry flat' : 'Machine wash cold and dry flat',
      fit: 'Low-profile stretch fit for comfortable layering',
      features: [
        { icon: 'i-lucide-layers-3', title: 'Layering Weight', desc: 'A slim profile slips neatly beneath a protective shell' },
        { icon: 'i-lucide-feather', title: 'Soft Warmth', desc: 'Breathable knit adds comfort without bulky insulation' },
        { icon: 'i-lucide-hand', title: 'Natural Flex', desc: 'Stretch construction follows the hand through daily movement' },
      ],
    }
  }

  if (/touch|commuter|city|everyday/.test(`${title} ${rawCategory}`)) {
    return {
      categoryName: 'Accessories',
      categoryKeyName: 'accessories',
      material: 'a smooth stretch shell with a brushed inner face',
      protection: 'commuter-friendly warmth and touchscreen dexterity',
      useCase: 'transit, driving, errands, and everyday city wear',
      care: 'Machine wash cold and air dry',
      fit: 'Streamlined everyday fit with a tidy cuff',
      features: [
        { icon: 'i-lucide-smartphone', title: 'Touchscreen Control', desc: 'Conductive fingertips keep essential phone controls within reach' },
        { icon: 'i-lucide-train-front', title: 'Commute Comfort', desc: 'Low-bulk warmth stays practical across changing environments' },
        { icon: 'i-lucide-grip', title: 'Daily Grip', desc: 'Palm texture adds confidence for steering wheels and handrails' },
      ],
    }
  }

  return {
    categoryName: raw.categoryName || 'Gloves',
    categoryKeyName: rawCategory || 'gloves',
    material: 'a wind-resistant woven shell with a soft insulating lining',
    protection: 'balanced warmth, grip, and everyday weather coverage',
    useCase: 'commuting, walking, travel, and general cold-weather use',
    care: 'Machine wash cold and air dry',
    fit: 'Comfortable regular fit with articulated fingers',
    features: [
      { icon: 'i-lucide-thermometer', title: 'Balanced Warmth', desc: 'Insulating construction keeps hands comfortable without excess bulk' },
      { icon: 'i-lucide-wind', title: 'Wind Resistance', desc: 'The woven outer helps reduce chill on exposed days' },
      { icon: 'i-lucide-grip', title: 'Reliable Grip', desc: 'Palm texture supports secure everyday handling' },
    ],
  }
}

const DETAIL_SENTENCES = [
  'A shaped cuff closes the gap at the wrist while keeping jacket sleeves easy to layer.',
  'Mapped stretch through the knuckles preserves a natural hand shape during longer wear.',
  'Reinforcement is concentrated at high-contact zones to add durability without unnecessary bulk.',
  'The lining is selected to manage warmth while remaining comfortable through stop-and-go activity.',
  'A clean wrist finish makes the glove easy to pull on, pack, and pair with everyday outerwear.',
  'The palm construction balances tactile feedback with the coverage needed for colder conditions.',
  'Low-profile seams reduce pressure points when gripping poles, handlebars, tools, or a steering wheel.',
  'Purposeful panel placement supports dexterity and keeps the silhouette streamlined.',
]

const BENEFIT_SENTENCES = [
  'It is tuned for dependable comfort when the forecast changes during the day.',
  'The result is a practical glove that transitions cleanly between active and everyday use.',
  'Its measured insulation keeps hand movement useful instead of feeling overbuilt.',
  'Every layer has a clear role, from weather protection outside to next-to-skin comfort within.',
  'The construction favors repeat wear, simple care, and a secure feel in motion.',
  'This balance makes it an easy reach for cold mornings and unpredictable shoulder seasons.',
  'A functional, understated finish lets the performance details do the work.',
]

const COLOR_SWATCHES: Record<string, string> = {
  black: '#1a1a1a',
  charcoal: '#4b5563',
  grey: '#8b8f97',
  gray: '#8b8f97',
  slate: '#64748b',
  stone: '#a8a29e',
  sand: '#c2a878',
  navy: '#263859',
  olive: '#5b6236',
  blue: '#315b8a',
  brown: '#704f38',
  red: '#a43d3d',
}

function normalizedSkus(raw: MockRawProduct, slug: string, price: number, currency: string, image: string) {
  const sourceSkus = raw.productSKUInfos?.length
    ? raw.productSKUInfos
    : raw.defaultSKU ? [raw.defaultSKU] : [{}]

  return sourceSkus.map((source: any, index: number) => {
    const parts = String(source?.name ?? '').split('/').map((part: string) => part.trim()).filter(Boolean)
    const colorName = parts[0] || ['Black', 'Slate', 'Navy', 'Sand'][index % 4]!
    const sizeName = parts[1] || (sourceSkus.length > 1 ? ['M', 'L', 'S', 'XL'][index % 4]! : 'One Size')
    const sourceId = String(source?.skuId ?? source?.id ?? source?.sku ?? index + 1)
    const skuId = `OZ-${slug.toUpperCase()}-${slugPart(sourceId).toUpperCase()}`
    const stock = Number(source?.stock ?? source?.stockQuantity ?? 12)

    return {
      ...source,
      id: skuId,
      skuId,
      name: `${colorName} / ${sizeName}`,
      isDefault: index === 0,
      sellingPrice: Number(source?.sellingPrice ?? source?.price ?? price),
      currencyName: String(source?.currencyName ?? currency),
      coverImage: String(source?.coverImage ?? image),
      stock: Number.isFinite(stock) ? stock : 12,
      stockQuantity: Number.isFinite(stock) ? stock : 12,
      colorId: slugPart(colorName),
      sizeId: slugPart(sizeName),
    }
  })
}

function enrichProduct(raw: MockRawProduct): MockRawProduct {
  const sourceCard = mapProductCard(raw)
  const slug = canonicalSlug(sourceCard.slug)
  const profile = profileFor(raw)
  const hash = stableHash(slug)
  // The storefront chrome is USD in the mock-first launch. Keep every PDP,
  // related card, and SKU on that same currency until a real FX-aware backend
  // source is wired in.
  const currency = 'USD'
  const skus = normalizedSkus(raw, slug, sourceCard.price, currency, sourceCard.image)
  const review = raw.review ?? MOCK_REVIEW_RATINGS.get(String(raw.id))
  const colors = [...new Map(skus.map(sku => [sku.colorId, {
    id: sku.colorId,
    name: String(sku.name).split('/')[0]!.trim(),
    swatchColor: COLOR_SWATCHES[sku.colorId] ?? '#7c7f82',
    image: sku.coverImage,
  }])).values()]
  const sizes = [...new Map(skus.map(sku => [sku.sizeId, {
    id: sku.sizeId,
    label: String(sku.name).split('/')[1]!.trim(),
  }])).values()]
  const galleryImages = [...new Set([
    sourceCard.image,
    ...skus.map(sku => String(sku.coverImage ?? '')),
    ...skus.flatMap((sku: any) => (sku.images ?? []).map((item: any) => String(item?.url ?? ''))),
  ].filter(Boolean))]
  const description = [
    `${sourceCard.title} pairs ${profile.material} with ${profile.protection} for ${profile.useCase}.`,
    DETAIL_SENTENCES[hash % DETAIL_SENTENCES.length],
    BENEFIT_SENTENCES[Math.floor(hash / DETAIL_SENTENCES.length) % BENEFIT_SENTENCES.length],
  ].join(' ')

  return {
    ...raw,
    keyName: slug,
    productName: sourceCard.title,
    coverImage: sourceCard.image,
    sellingPrice: sourceCard.price,
    currencyName: currency,
    ...(review ? { review } : {}),
    categoryName: raw.categoryName || profile.categoryName,
    categoryKeyName: raw.categoryKeyName || profile.categoryKeyName,
    subTitle: `${profile.protection} · Designed for ${profile.useCase}`,
    description,
    galleryImages,
    defaultSKU: skus[0],
    productSKUInfos: skus,
    colorOptions: colors,
    sizeOptions: sizes,
    skuList: skus.map((sku: any) => ({
      skuId: sku.skuId,
      colorId: sku.colorId,
      sizeId: sku.sizeId,
      price: sku.sellingPrice,
      originalPrice: sku.originalPrice,
      stock: sku.stock,
      available: sku.stock > 0,
    })),
    featureList: [
      ...profile.features,
      {
        icon: 'i-lucide-sparkles',
        title: 'Purposeful Finish',
        desc: DETAIL_SENTENCES[hash % DETAIL_SENTENCES.length],
      },
    ],
    specGroups: [
      {
        title: 'Materials & Care',
        specs: [
          { label: 'Construction', value: profile.material },
          { label: 'Care', value: profile.care },
        ],
      },
      {
        title: 'Performance',
        specs: [
          { label: 'Protection', value: profile.protection },
          { label: 'Best For', value: profile.useCase },
        ],
      },
      {
        title: 'Fit & Product',
        specs: [
          { label: 'Fit', value: profile.fit },
          { label: 'SKU', value: skus[0]!.skuId },
        ],
      },
    ],
  }
}

// Prefer dedicated merchandising fixtures over broader discovery/related
// surfaces when the same canonical slug appears more than once.
const CATALOG_SOURCE_ORDER: MockProductSurface[] = [
  'bestSellers',
  'newArrivals',
  'home',
  'collection',
  'searchResults',
  'accountHome',
  'accountSaved',
  'related',
  'searchDiscovery',
]

const RAW_PRODUCT_BY_SLUG = new Map<string, MockRawProduct>()
for (const surface of CATALOG_SOURCE_ORDER) {
  for (const raw of RAW_SURFACE_PRODUCTS[surface]) {
    const slug = String(raw.keyName ?? raw.slug ?? raw.id ?? '')
    if (!slug || RETIRED_SLUGS[slug] || RAW_PRODUCT_BY_SLUG.has(slug)) continue
    RAW_PRODUCT_BY_SLUG.set(slug, enrichProduct(raw))
  }
}

export function isCompleteMockProduct(raw?: MockRawProduct | null): boolean {
  if (!raw) return false
  const detail = mapProductDetail(raw)
  return Boolean(
    detail.slug
    && detail.title
    && detail.image
    && detail.price > 0
    && detail.currency
    && detail.description
    && detail.images.length
    && detail.variants.length
    && detail.variants.every(variant => variant.skuId),
  )
}

// One complete, canonical record powers cards, PDP lookup, and sitemap output.
// A shallow clone protects the catalog from accidental mutations by consumers.
export function fetchRawProduct(slug: string): MockRawProduct | null {
  const product = RAW_PRODUCT_BY_SLUG.get(slug)
  return product && isCompleteMockProduct(product) ? { ...product } : null
}

export function listMockProducts(surface: MockProductSurface): MockRawProduct[] {
  const slugs = RAW_SURFACE_PRODUCTS[surface]
    .map(raw => canonicalSlug(String(raw.keyName ?? raw.slug ?? raw.id ?? '')))
    .filter(Boolean)
  return [...new Set(slugs)]
    .map(slug => fetchRawProduct(slug))
    .filter((product): product is MockRawProduct => Boolean(product))
}

// Only complete, canonical products are indexable. Sorting keeps sitemap output
// stable when fixture order changes.
export function listProductSlugs(): string[] {
  return [...RAW_PRODUCT_BY_SLUG.entries()]
    .filter(([, product]) => isCompleteMockProduct(product))
    .map(([slug]) => slug)
    .sort()
}

export function fetchRawRelatedProducts(): MockRawProduct[] {
  return listMockProducts('related')
}
