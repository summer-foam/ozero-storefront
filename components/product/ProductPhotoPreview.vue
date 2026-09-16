<script setup lang="ts">
import { PDP_PREVIEW_PHOTOS } from '~~/config/pdp-preview'
const route = useRoute()
const exitLink = computed(() => {
  const query = { ...route.query }
  delete query.pdpPreview
  return { path: route.path, query, hash: route.hash }
})
</script>

<template>
  <section class="my-12" :aria-label="$t('commerce.pdp.preview')">
    <div class="flex flex-wrap items-center justify-between gap-3 bg-[#f2f1ec] px-4 py-4 text-xs min-[901px]:px-12">
      <p>{{ $t('commerce.pdp.preview') }}</p>
      <NuxtLink :to="exitLink" replace class="underline underline-offset-4">{{ $t('commerce.pdp.exitPreview') }}</NuxtLink>
    </div>
    <div class="grid gap-1 min-[901px]:grid-cols-2">
      <figure v-for="photo in PDP_PREVIEW_PHOTOS" :key="photo.src" class="relative">
        <NuxtImg :src="photo.src" :alt="photo.alt" sizes="100vw lg:50vw" loading="lazy" class="aspect-[4/5] w-full object-cover" />
        <figcaption class="absolute bottom-4 left-4 bg-white/90 px-3 py-2 text-xs">
          <a :href="photo.source" target="_blank" rel="noopener noreferrer" class="underline underline-offset-4">{{ `${photo.author} / Unsplash` }}</a>
        </figcaption>
      </figure>
    </div>
  </section>
</template>
