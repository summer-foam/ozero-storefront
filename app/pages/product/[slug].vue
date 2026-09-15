<template>
  <!-- Skeleton matters mainly for client-side route changes / the real-API path
       (SSR data is awaited in setup, so status is already resolved on first load). -->
  <ProductDetailSkeleton v-if="status === 'pending'" />
  <div v-else-if="product" class="pb-24 md:pb-0">
    <div class="container py-6">
      <Breadcrumb :items="breadcrumbItems" />
      <p v-if="browsingHistory.failed.value" class="mt-3 text-sm text-neutral-600" role="status">
        {{ $t('account.history.saveError') }}
        <button type="button" class="ml-2 underline underline-offset-4" @click="browsingHistory.retry">{{ $t('account.extras.retry') }}</button>
      </p>
    </div>

    <section class="container pb-12">
      <RestockRequestError
        v-if="restockAttempted && restock.error && !restock.modalOpen"
        class="mb-5"
        :error="restock.error"
        :busy="restock.busy"
        @retry="retryRestock"
      />
      <!-- Mobile-only header: title / price / rating above the gallery -->
      <div class="mb-4 md:hidden">
        <h1 class="text-2xl font-bold leading-tight">{{ product.title }}</h1>
        <div class="mt-2 flex items-center gap-3">
          <span class="text-xl font-semibold tabular-nums">{{ purchase.priceLabel }}</span>
          <template v-if="purchase.hasDiscount">
            <span class="text-base font-normal text-neutral-400 line-through tabular-nums">{{ purchase.originalPriceLabel }}</span>
            <span class="rounded-sm bg-[#FDE8E8] px-1.5 py-0.5 text-xs font-semibold text-[#D32F2F] tabular-nums">{{ purchase.discountLabel }}</span>
          </template>
          <span v-if="product.rating" class="text-xs text-neutral-500">
            <span class="text-[#FFA300]">★</span> {{ product.rating.average }} · {{ product.rating.count }} {{ $t('copy.reviews_18usiqe') }}
          </span>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-8 md:grid-cols-[1.5fr_1fr] md:gap-12">
        <ProductGallery :images="product.images" :alt="product.title" />
        <ProductPurchasePanel
          :product="product"
          :saved="wishlist.store.savedIds.includes(product.id)"
          :save-disabled="!isShopifyProductId(product.id)"
          :save-busy="wishlist.store.busy"
          :save-error="wishlist.errorMessage.value"
          @save="wishlist.store.toggle(product.id)"
          @retry-save="wishlist.store.initialize(true)"
        />
      </div>
    </section>

    <!-- <ProductFeatureRow :features="product.features" /> -->

    <ProductDetailsAccordion :features="product.features" />
    <!-- Shopify HTML is sanitized in the product adapter. -->
    <section v-if="product.descriptionHtml" class="container prose py-8" v-html="product.descriptionHtml" />

    <section v-if="product.specGroups.length" class="container py-16">
      <h2 class="mb-6 text-xl font-bold tracking-tight">{{ $t('commerce.product.specifications') }}</h2>
      <ProductSpecs :groups="product.specGroups" />
    </section>

    <ProductVideos :videos="product.videos" />

    <!-- Brand-story band sits after the core product info (features + specs) so
         the path to buy/details isn't interrupted; acts as a break before reviews. -->
    <EditorialBanner
      v-if="BLOG_ENABLED"
      eyebrow="The OZERO Standard"
      :title="'Engineered to\nKeep You Moving.'"
      :body="product.description"
      :cta="{ label: 'Read the Story', to: '/about' }"
      image-alt="OZERO glove lifestyle"
      :image-src="product.images[1] || product.image"
    />

    <ProductReviews
      :rating="reviewRating"
      :distribution="reviewDistribution"
      :reviews="reviewItems"
      :highlights="reviewHighlights"
      :total-count="reviewTotalCount"
      :has-more="reviewHasMore"
      :loading="reviewPending"
      :loading-more="reviewLoadingMore"
      :error="reviewError"
      @load-more="productReviews.loadMore"
      @retry="productReviews.retry"
    />

    <hr class="border-neutral-200">
    <ProductGridSection :title="$t('copy.youMayAlsoLike_szs0sv')" :products="(related || []).slice(0, 4)" :analytics-list="{ id: 'pdp_related', name: 'Related products' }" />

    <!-- Mobile sticky Add-to-Bag bar — desktop uses the panel's own button -->
    <div class="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-sm md:hidden">
      <ProductPurchaseAction />
    </div>

    <RestockModal
      :open="restock.modalOpen"
      :candidate="restock.candidate"
      :busy="restock.busy"
      :error="restock.error"
      :confirmed="restock.confirmed"
      :status="restock.subscriptionStatus"
      @close="restock.close"
      @confirm="restock.confirm"
      @cancel="restock.cancelCurrent"
    />
  </div>
</template>

<script setup lang="ts">
import { BLOG_ENABLED } from '~~/config/blog'
import { buildBreadcrumbSchema, buildProductSchema } from '~~/utils/schema'
import { ProductPurchaseKey, useProductPurchase } from '~~/composables/useProductPurchase'
import { readRestockReturnIntent } from '~~/composables/useRestock'
import { ProductDetailsNavKey, useProductDetailsNav } from '~~/composables/useProductDetailsNav'
import { useProductReviews } from '~~/composables/useProductReviews'
import { isIndexableStorefrontPath, type ProductAlternativesState, type StorefrontAlternative } from '~~/utils/storefront-seo'

const route = useRoute()
const slug = computed(() => String(route.params.slug))
const storefront = useStorefrontMarket()
const wishlist = useWishlist()

const { fetchBySlug, fetchRelated } = useProductDetail()

const { data: product, status, error: productError } = await useAsyncData(
  () => storefront.cacheKey('product', slug.value),
  () => fetchBySlug(slug.value),
  { watch: [slug, storefront.market] },
)

// Resolved-but-empty → route through the global error.vue 404 branch.
// createError thrown in setup triggers error.vue on both SSR and client-side
// navigation to a bad slug in Nuxt 4.
if (productError.value) {
  throw createError({ statusCode: productError.value.statusCode || 502, statusMessage: 'Product temporarily unavailable' })
}
if (!product.value) {
  throw createError({ statusCode: 404, statusMessage: 'Product not found' })
}

const { data: related } = await useAsyncData(
  () => storefront.cacheKey('product-related', slug.value),
  () => fetchRelated(),
  { watch: [slug, storefront.market] },
)
const productReviews = useProductReviews(() => product.value?.id, { pageSize: 6 })
const browsingHistory = useBrowsingHistoryTracking(() => status.value === 'success' ? product.value?.id : undefined)
const reviewRating = computed(() => productReviews.rating.value ?? product.value?.rating)
const reviewDistribution = computed(() => productReviews.distribution.value)
const reviewItems = computed(() => productReviews.items.value)
const reviewHighlights = computed(() => productReviews.highlights.value)
const reviewTotalCount = computed(() => productReviews.totalCount.value || product.value?.rating?.count || 0)
const reviewHasMore = computed(() => productReviews.hasMore.value)
const reviewPending = computed(() => productReviews.pending.value)
const reviewLoadingMore = computed(() => productReviews.loadingMore.value)
const reviewError = computed(() => productReviews.error.value)

// Shared purchase controller: drives the mobile header price, the panel
// selectors/desktop button, and the mobile sticky bar from one source of truth.
const restock = useRestock()
const restockAttempted = ref(false)
function selectedVariantTitle(variantId: string) {
  const current = product.value
  const variant = current?.variants.find(item => item.skuId === variantId)
  if (!current || !variant) return ''
  return variant.title
    || [
      current.colors.find(color => color.id === variant.colorId)?.name,
      current.sizes.find(size => size.id === variant.sizeId)?.label,
    ].filter(Boolean).join(' / ')
}
watch([status, productError, product], () => {
  if (status.value === 'pending') return
  if (productError.value) showError({ statusCode: productError.value.statusCode || 502, statusMessage: 'Product temporarily unavailable' })
  else if (status.value === 'success' && !product.value) showError({ statusCode: 404, statusMessage: 'Product not available in this region' })
})

const productAlternatives = useState<ProductAlternativesState | null>('storefront-product-alternatives', () => null)
const { data: alternateLinks } = await useAsyncData(
  () => storefront.cacheKey('product-alternatives', slug.value),
  async () => {
    const path = route.path
    if (!isIndexableStorefrontPath(path) || useRuntimeConfig().public.useMock) return { path, alternatives: [] }
    // SEO outages must omit alternatives, never turn a purchasable PDP into 404.
    const alternatives = await $fetch<StorefrontAlternative[]>('/api/shopify/product-alternatives', { query: { path } }).catch(() => [])
    return { path, alternatives }
  },
)
watch(alternateLinks, value => { productAlternatives.value = value ?? null }, { immediate: true })
async function requestRestock(variantId: string) {
  if (!product.value) return
  restockAttempted.value = true
  await restock.request({
    variantId,
    title: product.value.title,
    variantTitle: selectedVariantTitle(variantId),
  }, `/product/${slug.value}`)
}
function retryRestock() {
  const current = product.value?.variants.find(item =>
    item.colorId === purchase.selectedColor && item.sizeId === purchase.selectedSize,
  )
  if (current && !current.available) void requestRestock(current.skuId)
}
const purchase = useProductPurchase(() => product.value, {
  restockEnabled: () => restock.enabled,
  onRestock: requestRestock,
})
useAnalyticsProduct(product, slug, () => status.value === 'success')
provide(ProductPurchaseKey, purchase)

onMounted(async () => {
  await restock.initialize()
  const variantId = typeof route.query.variant === 'string' ? route.query.variant : ''
  if (!variantId || !purchase.selectVariant(variantId)) return
  const restockIntent = readRestockReturnIntent(route.query)
  if (!restockIntent) return
  const variant = product.value?.variants.find(item => item.skuId === variantId)
  await navigateTo({ path: route.path, query: { variant: variantId } }, { replace: true })
  if (variant && !variant.available) await requestRestock(restockIntent)
})

// Links the purchase panel's Details rows to the lower Details accordion:
// clicking a row opens the matching item and scrolls the section into view.
const detailsNav = useProductDetailsNav()
provide(ProductDetailsNavKey, detailsNav)

const { siteUrl } = useRuntimeConfig().public
const localePath = useLocalePath()
const { t } = useI18n()
const baseUrl = computed(() => String(siteUrl).replace(/\/$/, ''))
const canonicalUrl = computed(() => `${baseUrl.value}${localePath(`/product/${slug.value}`)}`)
const productCategory = computed(() => product.value?.category)

const breadcrumbItems = computed(() => [
  { label: t('common.nav.home'), to: localePath('/') },
  ...(productCategory.value
    ? [{ label: productCategory.value.title, to: localePath(`/collections/${productCategory.value.slug}`) }]
    : []),
  { label: product.value?.title ?? '' },
])

const inStock = computed(() =>
  !product.value?.variants.length || product.value.variants.some(v => v.available)
)

// title is left bare — @nuxtjs/seo's titleTemplate appends the site name ("| OZERO").
// og:type is overridden to 'product' in the useHead block below (unhead's
// useSeoMeta ogType union has no 'product' member, so raw meta tags are used).
useSeoMeta({
  title: () => product.value?.title ?? 'Product',
  description: () => product.value?.subtitle || product.value?.description || '',
  ogImage: () => product.value?.image,
})

useHead(() => {
  if (!product.value) return {}
  const productSchema = buildProductSchema({
    name: product.value.title,
    image: product.value.image,
    description: product.value.description,
    price: product.value.price,
    currency: product.value.currency,
    availability: inStock.value ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    url: canonicalUrl.value,
    brand: 'OZERO',
    sku: product.value.variants[0]?.skuId ?? product.value.id,
    rating: product.value.rating,
  })
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: t('common.nav.home'), url: `${baseUrl.value}${localePath('/')}` },
    ...(productCategory.value
      ? [{ name: productCategory.value.title, url: `${baseUrl.value}${localePath(`/collections/${productCategory.value.slug}`)}` }]
      : []),
    { name: product.value.title, url: canonicalUrl.value },
  ])
  return {
    // Override the site-wide og:type ('website', set in app.vue) with 'product'
    // and add the product price OG tags. Raw meta tags are used because unhead's
    // useSeoMeta ogType union has no 'product' member.
    meta: [
      { property: 'og:type', content: 'product' },
      { property: 'product:price:amount', content: String(product.value.price) },
      { property: 'product:price:currency', content: product.value.currency },
    ],
    script: [
      { type: 'application/ld+json', innerHTML: JSON.stringify(productSchema) },
      { type: 'application/ld+json', innerHTML: JSON.stringify(breadcrumbSchema) },
    ],
  }
})
</script>
