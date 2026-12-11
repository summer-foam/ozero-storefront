<template>
  <div>
    <HeroSection :slides="heroSlides" />
    <!-- Home trust information is temporarily hidden. See docs/home-trust-visibility.md. -->
    <ProductGridSkeleton v-if="pending" :title="$t('content.home.bestSellers')" />
    <BestSellersSection
      v-else
      elevated
      :title="$t('content.home.bestSellers')"
      :products="bestSellers"
      view-all-to="/best-sellers"
      :analytics-list="{ id: 'home_best_sellers', name: 'Home best sellers' }"
    />
    <EditorialBanner v-bind="editorial" />
    <div v-if="pending" class="bg-stone-100">
      <ProductGridSkeleton :title="$t('content.home.onlyAtOzero')" />
    </div>
    <BestSellersSection
      v-else-if="onlyAtOzero.length"
      elevated
      view-all-on-mobile
      tone="warm"
      :title="$t('content.home.onlyAtOzero')"
      :products="onlyAtOzero"
      view-all-to="/only-at-ozero"
      :analytics-list="{ id: 'home_only_at_ozero', name: 'Home only at OZERO' }"
    />
    <ProductGridSkeleton v-if="pending" :title="$t('content.home.newArrivals')" />
    <NewArrivalsSection
      v-else
      elevated
      :title="$t('content.home.newArrivals')"
      :products="newArrivals"
      view-all-to="/new-arrivals"
      :analytics-list="{ id: 'home_new_arrivals', name: 'Home new arrivals' }"
    />
    <CategoryTiles :items="categoryTiles" />
    <BlogPreview v-if="blogPosts.length" :posts="blogPosts" />
  </div>
</template>

<script setup lang="ts">
import { HOME_CATEGORY_IMAGES } from '~~/config/home-category-images'

definePageMeta({ heroHeader: true })

useSeoMeta({
  title: 'OZERO — Engineered for Every Element',
  description: 'Premium gloves built for warmth, grip, and everyday comfort.',
})

// `pending` drives the homepage product section skeletons.
// TODO: with the mock layer (NUXT_PUBLIC_USE_MOCK) data resolves instantly, so the
// skeleton mainly serves the real-API path where the Home request is slower.
const { heroSlides, bestSellers, onlyAtOzero, newArrivals, categories, editorial, pending } = await useHomePage()
const route = useRoute()

// Keep the header readable when Shopify has no published, usable home banner.
watchEffect(() => {
  route.meta.heroHeader = heroSlides.value.length > 0
})

// Default tile gradients, used only when a category has no image. TODO: source
// per-category background/theme from the backend if the design needs it.
const TILE_GRADIENTS = [
  'bg-gradient-to-br from-neutral-200 to-neutral-300',
  'bg-gradient-to-br from-neutral-200 to-green-100',
  'bg-gradient-to-br from-neutral-200 to-amber-100',
]

const categoryTiles = computed(() =>
  categories.value.map((c, i) => ({
    label: c.title,
    sublabel: c.productCount != null ? `${c.productCount} styles` : '',
    slug: c.slug,
    bgClass: TILE_GRADIENTS[i % TILE_GRADIENTS.length] as string,
    image: c.image || HOME_CATEGORY_IMAGES[c.slug],
  }))
)

const { locale } = useI18n()
const blogEnabled = useBlogEnabled()
// The journal is optional: load after hydration without delaying the home SSR.
const { data: blogPage, status: blogStatus } = useBlogPosts({}, { clientOnly: true, key: 'home-blog' })
const blogPosts = computed(() => blogEnabled && locale.value === 'en' && blogStatus.value === 'success' ? (blogPage.value?.posts ?? []).slice(0, 3) : [])
</script>
