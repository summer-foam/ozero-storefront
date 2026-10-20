<script setup lang="ts">
defineProps<{
  images: Array<{ url: string; alt: string; width?: number; height?: number }>
}>()
const headingId = useId()
</script>

<template>
  <section v-if="images.length" class="product-detail-images container" :aria-labelledby="headingId">
    <h2 :id="headingId" class="mb-6 text-xl font-normal tracking-tight">
      {{ $t('commerce.pdp.description') }}
    </h2>
    <div class="mx-auto flex max-w-[960px] flex-col gap-4 min-[901px]:gap-6">
      <NuxtImg
        v-for="image in images"
        :key="image.url"
        :src="image.url"
        :alt="image.alt"
        :width="image.width"
        :height="image.height"
        sizes="100vw sm:100vw lg:960px"
        loading="lazy"
        decoding="async"
        class="block h-auto w-full"
      />
    </div>
  </section>
</template>

<style scoped>
.product-detail-images { padding-block: 32px 48px; }
@media (min-width: 901px) {
  .product-detail-images { padding-block: 48px 72px; }
}
</style>
