<template>
  <section v-if="videos.length" class="container py-16">
    <h2 class="mb-6 text-xl font-bold tracking-tight">{{ $t('commerce.product.videos') }}</h2>
    <div class="grid gap-8" :class="videos.length > 1 ? 'md:grid-cols-2' : ''">
      <figure v-for="video in videos" :key="video.id">
        <div class="relative aspect-video overflow-hidden rounded-lg bg-neutral-100">
          <template v-if="video.embedUrl">
            <iframe
              v-if="activeVideo === video.id"
              :src="video.embedUrl"
              :title="video.title"
              class="absolute inset-0 h-full w-full border-0"
              allow="fullscreen; picture-in-picture"
              allowfullscreen
              referrerpolicy="strict-origin-when-cross-origin"
            />
            <button
              v-else
              type="button"
              class="group absolute inset-0 flex h-full w-full items-center justify-center focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-neutral-900"
              :aria-label="$t('commerce.product.playVideo', { title: video.title })"
              @click="activeVideo = video.id"
            >
              <NuxtImg v-if="video.coverImage" :src="video.coverImage" alt="" loading="lazy" class="absolute inset-0 h-full w-full object-cover" />
              <span class="relative flex size-14 items-center justify-center rounded-full bg-white text-neutral-900 shadow-sm transition-transform group-hover:scale-110">
                <UIcon name="i-lucide-play" class="size-6" aria-hidden="true" />
              </span>
            </button>
          </template>
          <!-- eslint-disable-next-line vuejs-accessibility/media-has-caption -- Shopify Storefront Video does not expose caption tracks. -->
          <video
            v-else
            :key="video.url"
            :poster="video.coverImage || undefined"
            :aria-label="video.title"
            controls
            playsinline
            preload="none"
            class="absolute inset-0 h-full w-full"
          >
            <source :src="video.url" :type="video.mimeType">
            <a :href="video.url">{{ video.title }}</a>
          </video>
        </div>
        <figcaption class="mt-3 text-sm font-semibold">{{ video.title }}</figcaption>
      </figure>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ProductVideo } from '~~/types/product'

const props = defineProps<{ videos: ProductVideo[] }>()
const activeVideo = ref<string | null>(null)
watch(() => props.videos, () => { activeVideo.value = null })
</script>
