<template>
  <section class="container py-16">
    <h2 class="text-xl font-bold tracking-tight">Reviews</h2>
    <div v-if="rating" class="mt-3 flex items-center gap-3">
      <span class="text-2xl font-bold">{{ rating.average }}</span>
      <span class="text-[#FFA300]">{{ '★'.repeat(filledStars) }}<span class="text-neutral-300">{{ '☆'.repeat(5 - filledStars) }}</span></span>
      <span class="text-sm text-neutral-500">Based on {{ rating.count }} reviews</span>
    </div>

    <!-- TODO(phase2): Wire up the real reviews backend. These are placeholder reviews for now. -->
    <div class="mt-8 grid gap-6 md:grid-cols-3">
      <figure v-for="review in placeholderReviews" :key="review.id" class="border-t border-neutral-200 pt-4">
        <figcaption class="text-sm font-semibold">{{ review.author }}</figcaption>
        <p class="mt-1 text-[#FFA300]">★★★★★</p>
        <blockquote class="mt-2 text-sm leading-relaxed text-neutral-600">{{ review.body }}</blockquote>
      </figure>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ProductRating } from '~~/types/product'

const props = defineProps<{ rating?: ProductRating }>()

const filledStars = computed(() => Math.max(0, Math.min(5, Math.round(props.rating?.average ?? 0))))

const placeholderReviews = [
  { id: 'r1', author: 'Marcus L.', body: 'Used them for winter bike commuting for a month — my hands stayed warm the whole time and the touchscreen works great.' },
  { id: 'r2', author: 'Yuki T.', body: 'The palm grip is excellent and holds the handlebars securely. The fit runs slim, so I\'d recommend going up a size.' },
  { id: 'r3', author: 'Priya S.', body: 'Solidly made with noticeable wind protection — well worth the price.' },
]
</script>
