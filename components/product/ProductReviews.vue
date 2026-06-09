<template>
  <section class="container py-16">
    <h2 class="text-xl font-bold tracking-tight">评价</h2>
    <div v-if="rating" class="mt-3 flex items-center gap-3">
      <span class="text-2xl font-bold">{{ rating.average }}</span>
      <span class="text-[#FFA300]">{{ '★'.repeat(filledStars) }}<span class="text-neutral-300">{{ '☆'.repeat(5 - filledStars) }}</span></span>
      <span class="text-sm text-neutral-500">基于 {{ rating.count }} 条评价</span>
    </div>

    <!-- TODO(phase2): 接入真实评价后端。当前为占位评论。 -->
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
  { id: 'r1', author: 'Marcus L.', body: '冬季骑行通勤一个月,手部全程温暖,触屏也很灵敏。' },
  { id: 'r2', author: 'Yuki T.', body: '掌心防滑做得很好,握把很稳。版型偏修身,建议选大一码。' },
  { id: 'r3', author: 'Priya S.', body: '做工扎实,防风效果明显,值得这个价格。' },
]
</script>
