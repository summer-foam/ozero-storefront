<template>
  <div>
    <HeroSection
      eyebrow="New Season"
      :title="'Engineered for\nEvery Element'"
      subtitle="Gloves built for warmth, grip, and precision — from daily commute to mountain ridge."
      :primary-cta="{ label: 'Shop Now', to: '/collections/winter-gloves' }"
      :secondary-cta="{ label: 'Explore All', to: '/collections' }"
    />
    <TrustBar />
    <CategoryTiles :items="categories" />
    <hr class="border-neutral-200">
    <ProductGridSection title="Best Sellers" view-all-to="/collections" />
    <hr class="border-neutral-200">
    <EditorialBanner
      eyebrow="The OZERO Philosophy"
      :title="'Grip the World.\nFeel Everything.'"
      body="We design every glove from first principles — analysing how heat, moisture, and movement interact, so your hands perform exactly when you need them to."
      :cta="{ label: 'Read More', to: '/about' }"
      image-alt="OZERO editorial lifestyle image"
    />
    <hr class="border-neutral-200">
    <BlogPreview :posts="blogPosts" />
  </div>
</template>

<script setup lang="ts">
import type { BlogPostSummary } from '~~/types/blog'

useSeoMeta({
  title: 'OZERO — Engineered for Every Element',
  description: 'Premium gloves built for warmth, grip, and everyday comfort.',
})

const categories = [
  { label: 'Winter Gloves', sublabel: '12 styles', slug: 'winter-gloves', bgClass: 'bg-gradient-to-br from-neutral-200 to-neutral-300' },
  { label: 'Sport & Training', sublabel: '8 styles', slug: 'sport', bgClass: 'bg-gradient-to-br from-neutral-200 to-green-100' },
  { label: 'Accessories', sublabel: '6 styles', slug: 'accessories', bgClass: 'bg-gradient-to-br from-neutral-200 to-amber-100' },
]

const blogPosts: BlogPostSummary[] = [
  { id: 'b1', slug: 'winter-hiking-gloves', title: 'How to Choose the Right Glove for Winter Hiking', tag: 'Gear Guide', publishedAt: 'May 28, 2026' },
  { id: 'b2', slug: 'hand-warmth-running', title: 'Why Hand Warmth Affects Your Entire Run', tag: 'Training', publishedAt: 'May 20, 2026' },
  { id: 'b3', slug: 'thermal-mapping', title: 'Inside Our Thermal Mapping Process', tag: 'Technology', publishedAt: 'May 12, 2026' },
]
</script>
