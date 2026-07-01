// TODO(backend): Placeholder mock. Delete this file once the backend is wired up and fetch via services/api/product.ts instead.
/* eslint-disable @typescript-eslint/no-explicit-any */
import bestSellersFixture from '~~/services/mocks/best-sellers.fixture.json'
import newArrivalsFixture from '~~/services/mocks/new-arrivals.fixture.json'
import homeFixture from '~~/services/mocks/home.fixture.json'
import collectionProductsFixture from '~~/services/mocks/collection-products.fixture.json'

const IMG = (id: string) => `https://images.unsplash.com/${id}?w=900&q=80&fit=crop&auto=format`

// Every mock fixture that renders a product card links to /product/<keyName>, but
// only `thermal-pro-glove` has a full PDP record below. Collect the card slugs from
// each fixture so those cards resolve to the placeholder PDP (same fallback the
// related-products use) instead of 404-ing.
// TODO(backend): remove once real product records back every list; the live API 404s unknown slugs.
function collectFixtureSlugs(): string[] {
  const sources: any[] = [
    ...(bestSellersFixture as any[]),
    ...(newArrivalsFixture as any[]),
    ...((homeFixture as any).homeNewProducts ?? []),
    ...((homeFixture as any).bestSellers ?? []),
    ...((collectionProductsFixture as any).redisProductModels ?? []),
  ]
  return sources.map(p => p?.keyName).filter((k): k is string => typeof k === 'string')
}

const RAW_PRODUCTS: Record<string, any> = {
  'thermal-pro-glove': {
    id: 101,
    keyName: 'thermal-pro-glove',
    productName: 'Thermal Pro Glove',
    categoryName: 'Men',
    categoryKeyName: 'men',
    subTitle: 'Constant temperature and windproof · Touchscreen compatible · Ideal for daily commuting',
    coverImage: IMG('photo-1675652807734-fdfbfea4fc4e'),
    galleryImages: [
      IMG('photo-1675652807734-fdfbfea4fc4e'),
      IMG('photo-1517212822456-e33c70f5b6c3'),
      IMG('photo-1516659654920-14d41d924383'),
      IMG('photo-1544817286-df012b241a01'),
    ],
    sellingPrice: 380,
    currencyName: 'HKD',
    description: 'Features a thermostatic insulated lining and windproof outer shell, with conductive yarn at the fingertips for touchscreen operation and silicone-textured palms for a stable grip. Designed specifically for winter commuting and outdoor activities.',
    colorOptions: [
      { id: 'black', name: 'Black', swatchColor: '#1a1a1a', image: IMG('photo-1675652807734-fdfbfea4fc4e') },
      { id: 'grey', name: 'Storm Grey', swatchColor: '#9a9a9a', image: IMG('photo-1516659654920-14d41d924383') },
      { id: 'orange', name: 'Signal Orange', swatchColor: '#FFA300', image: IMG('photo-1544817286-df012b241a01') },
      // TODO(backend): demo colour with every size out of stock — shows the struck-through
      // swatch + "Sold out online." banner. Remove once real availability data is wired.
      { id: 'ivy', name: 'Ivy Grove', swatchColor: '#5b6236', image: IMG('photo-1517212822456-e33c70f5b6c3') },
    ],
    sizeOptions: [
      { id: 's', label: 'S' },
      { id: 'm', label: 'M' },
      { id: 'l', label: 'L' },
      { id: 'xl', label: 'XL' },
    ],
    // TODO(backend): `originalPrice` mirrors the SKU-level list price from
    // GetProductDetailDataSource (sellingPrice/originalPrice/discountPercentage).
    // Items where originalPrice === price represent "no discount" to exercise the
    // hidden-strikethrough branch.
    skuList: [
      { skuId: 'tp-black-s', colorId: 'black', sizeId: 's', price: 380, originalPrice: 480, stock: 5 },
      { skuId: 'tp-black-m', colorId: 'black', sizeId: 'm', price: 380, originalPrice: 480, stock: 8 },
      { skuId: 'tp-black-l', colorId: 'black', sizeId: 'l', price: 380, originalPrice: 480, stock: 0 },
      // No discount on this SKU — strikethrough + badge must NOT show.
      { skuId: 'tp-black-xl', colorId: 'black', sizeId: 'xl', price: 400, originalPrice: 400, stock: 3 },
      { skuId: 'tp-grey-s', colorId: 'grey', sizeId: 's', price: 380, originalPrice: 450, stock: 4 },
      { skuId: 'tp-grey-m', colorId: 'grey', sizeId: 'm', price: 380, originalPrice: 450, stock: 6 },
      { skuId: 'tp-grey-l', colorId: 'grey', sizeId: 'l', price: 380, originalPrice: 450, stock: 2 },
      { skuId: 'tp-grey-xl', colorId: 'grey', sizeId: 'xl', price: 400, originalPrice: 400, stock: 0 },
      { skuId: 'tp-orange-s', colorId: 'orange', sizeId: 's', price: 420, originalPrice: 520, stock: 3 },
      { skuId: 'tp-orange-m', colorId: 'orange', sizeId: 'm', price: 420, originalPrice: 520, stock: 5 },
      { skuId: 'tp-orange-l', colorId: 'orange', sizeId: 'l', price: 420, originalPrice: 520, stock: 1 },
      // No discount on this SKU — strikethrough + badge must NOT show.
      { skuId: 'tp-orange-xl', colorId: 'orange', sizeId: 'xl', price: 440, originalPrice: 440, stock: 0 },
      // TODO(backend): 'ivy' colour fully sold out — demonstrates colour-level strike + banner.
      { skuId: 'tp-ivy-s', colorId: 'ivy', sizeId: 's', price: 380, originalPrice: 480, stock: 0 },
      { skuId: 'tp-ivy-m', colorId: 'ivy', sizeId: 'm', price: 380, originalPrice: 480, stock: 0 },
      { skuId: 'tp-ivy-l', colorId: 'ivy', sizeId: 'l', price: 380, originalPrice: 480, stock: 0 },
      { skuId: 'tp-ivy-xl', colorId: 'ivy', sizeId: 'xl', price: 400, originalPrice: 400, stock: 0 },
    ],
    featureList: [
      { icon: 'i-lucide-thermometer', title: 'Constant Warmth', desc: 'Insulated lining locks in hand warmth' },
      { icon: 'i-lucide-grip', title: 'Silicone Grip', desc: 'Textured palm for a stable grip' },
      { icon: 'i-lucide-smartphone', title: 'Touchscreen Fingertips', desc: 'Conductive yarn lets you operate without removing them' },
      { icon: 'i-lucide-wind', title: 'Windproof & Water-repellent', desc: 'Outer shell resists wind and light rain' },
    ],
    specGroups: [
      {
        title: 'Materials & Care',
        specs: [
          { label: 'Outer Shell', value: 'Windproof nylon' },
          { label: 'Lining', value: 'Thermostatic insulating fleece' },
          { label: 'Care', value: 'Hand wash at 30°C, dry in shade' },
        ],
      },
      {
        title: 'Technical Specs',
        specs: [
          { label: 'Warmth Level', value: 'Level 3 / 5' },
          { label: 'Touchscreen', value: 'Thumb + index finger' },
          { label: 'Water Resistance', value: 'DWR water-repellent coating' },
        ],
      },
      {
        title: 'Fit Notes',
        specs: [
          { label: 'Fit', value: 'Slim, close fit' },
          { label: 'Recommendation', value: 'Size up if between two sizes' },
        ],
      },
    ],
    rating: { average: 4.8, count: 126 },
  },
}

const DEFAULT_SLUG = 'thermal-pro-glove'

// Slugs that resolve in the demo: real product records plus the related-product
// links, which have no full mock record yet and reuse the default placeholder so
// "You May Also Like" navigation works. Genuinely unknown slugs are NOT in here.
const KNOWN_SLUGS = new Set<string>([
  ...Object.keys(RAW_PRODUCTS),
  ...fetchRawRelatedProducts().map(p => String(p.keyName)),
  ...collectFixtureSlugs(),
])

// All product slugs that resolve to a PDP — consumed by the sitemap source route.
// TODO(backend): replace with the real product-list API in Phase 2.
export function listProductSlugs(): string[] {
  return [...KNOWN_SLUGS]
}

// TODO(backend): Replace with a real API call. Currently returns the raw shape for the adapter to map.
export function fetchRawProduct(slug: string): any | null {
  if (RAW_PRODUCTS[slug]) return RAW_PRODUCTS[slug]
  // TODO(backend): related-product links lack a full mock record, so reuse the
  // default placeholder for them. The real API should 404 for any unknown slug.
  if (KNOWN_SLUGS.has(slug)) return { ...RAW_PRODUCTS[DEFAULT_SLUG], keyName: slug }
  // Truly unknown slug → null, so the page throws a 404 (the real-API behaviour).
  return null
}

// TODO(backend): Related-products placeholder; swap to GetBestSellersProducts in Phase 2.
export function fetchRawRelatedProducts(): any[] {
  return [
    { id: 201, keyName: 'touchscreen-running-gloves', productName: 'Touchscreen Running Gloves', coverImage: IMG('photo-1517212822456-e33c70f5b6c3'), sellingPrice: 320, currencyName: 'HKD' },
    { id: 202, keyName: 'insulated-ski-gloves', productName: 'Insulated Ski Gloves', coverImage: IMG('photo-1739606944845-2f668669bf83'), sellingPrice: 580, currencyName: 'HKD' },
    { id: 203, keyName: 'liner-gloves', productName: 'Liner Gloves', coverImage: IMG('photo-1516659654920-14d41d924383'), sellingPrice: 220, currencyName: 'HKD' },
    { id: 204, keyName: 'work-grip-gloves', productName: 'Work Grip Gloves', coverImage: IMG('photo-1544817286-df012b241a01'), sellingPrice: 280, currencyName: 'HKD' },
  ]
}
