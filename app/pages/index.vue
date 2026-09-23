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
    <BlogPreview v-if="BLOG_ENABLED" :posts="blogPosts" />
  </div>
</template>

<script setup lang="ts">
import type { BlogPostSummary } from '~~/types/blog'
import { BLOG_ENABLED } from '~~/config/blog'
import { HOME_CATEGORY_IMAGES } from '~~/config/home-category-images'

definePageMeta({ heroHeader: true })

useSeoMeta({
  title: 'OZERO — Engineered for Every Element',
  description: 'Premium gloves built for warmth, grip, and everyday comfort.',
})

// `pending` drives the Best Sellers / New Arrivals section skeletons below.
// TODO: with the mock layer (NUXT_PUBLIC_USE_MOCK) data resolves instantly, so the
// skeleton mainly serves the real-API path where the Home request is slower.
const { heroSlides, bestSellers, newArrivals, categories, editorial, pending } = await useHomePage()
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

// TODO: source these from the blog provider (services/providers/BlogProvider)
// via useHomePage() like the other home sections — currently hardcoded mock data.
const blogPosts: BlogPostSummary[] = [
  { id: 'b1', slug: 'winter-hiking-gloves', title: 'How to Choose the Right Glove for Winter Hiking', tag: 'Gear Guide', publishedAt: 'May 28, 2026', coverImage: 'https://images.unsplash.com/photo-1469026140142-cb239ea68152?w=800&q=80&fit=crop&auto=format' },
  { id: 'b2', slug: 'hand-warmth-running', title: 'Why Hand Warmth Affects Your Entire Run', tag: 'Training', publishedAt: 'May 20, 2026', coverImage: 'https://images.unsplash.com/photo-1533240332313-0db49b459ad6?w=800&q=80&fit=crop&auto=format' },
  { id: 'b3', slug: 'thermal-mapping', title: 'Inside Our Thermal Mapping Process', tag: 'Technology', publishedAt: 'May 12, 2026', coverImage: 'https://images.unsplash.com/photo-1752503650851-cbc3f8b00679?w=800&q=80&fit=crop&auto=format' },
]
</script>
