<template>
  <div v-if="product">
    <div class="container py-6">
      <Breadcrumb :items="breadcrumbItems" />
    </div>

    <section class="container pb-12">
      <div class="grid grid-cols-1 gap-8 md:grid-cols-[1.5fr_1fr] md:gap-12">
        <ProductGallery :images="product.images" :alt="product.title" />
        <ProductPurchasePanel :product="product" />
      </div>
    </section>

    <EditorialBanner
      eyebrow="The OZERO Standard"
      :title="'Engineered to\nKeep You Moving.'"
      :body="product.description"
      :cta="{ label: 'Read the Story', to: '/about' }"
      image-alt="OZERO glove lifestyle"
      :image-src="product.images[1] || product.image"
    />

    <ProductFeatureRow :features="product.features" />

    <section class="container py-16">
      <h2 class="mb-6 text-xl font-bold tracking-tight">Product Specifications</h2>
      <ProductSpecs :groups="product.specGroups" />
    </section>

    <ProductReviews :rating="product.rating" />

    <hr class="border-neutral-200">
    <ProductGridSection title="You May Also Like" :products="related || []" view-all-to="/collections" />
  </div>
</template>

<script setup lang="ts">
import { buildBreadcrumbSchema, buildProductSchema } from '~~/utils/schema'

const route = useRoute()
const slug = computed(() => String(route.params.slug))

const { fetchBySlug, fetchRelated } = useProductDetail()

const { data: product } = await useAsyncData(
  () => `product-${slug.value}`,
  () => fetchBySlug(slug.value)
)
const { data: related } = await useAsyncData(() => `product-related-${slug.value}`, () => fetchRelated())

const { siteUrl } = useRuntimeConfig().public
const baseUrl = computed(() => String(siteUrl).replace(/\/$/, ''))
const canonicalUrl = computed(() => `${baseUrl.value}/product/${slug.value}`)

const breadcrumbItems = computed(() => [
  { label: 'Home', to: '/' },
  { label: 'Gloves', to: '/collections' },
  { label: product.value?.title ?? '' },
])

const inStock = computed(() =>
  !product.value?.variants.length || product.value.variants.some(v => v.available)
)

// title is left bare — @nuxtjs/seo's titleTemplate appends the site name ("| OZERO").
// ogType inherits the global 'website' default (app.vue); unhead's type union has no 'product'.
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
  })
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: 'Home', url: `${baseUrl.value}/` },
    { name: 'Gloves', url: `${baseUrl.value}/collections` },
    { name: product.value.title },
  ])
  return {
    script: [
      { type: 'application/ld+json', innerHTML: JSON.stringify(productSchema) },
      { type: 'application/ld+json', innerHTML: JSON.stringify(breadcrumbSchema) },
    ],
  }
})
</script>
