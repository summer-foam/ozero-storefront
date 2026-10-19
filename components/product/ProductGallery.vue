<template>
  <div class="w-full max-w-[660px]">
    <!-- Empty state: keep layout stable with the same 22:27 ratio box -->
    <div
      v-if="!images.length"
      class="aspect-[22/27] w-full overflow-hidden rounded-lg bg-neutral-100"
    />

    <template v-else>
      <!-- Main carousel: swipe on mobile, arrows on desktop, click to zoom -->
      <UCarousel
        ref="mainCarousel"
        v-slot="{ item, index }"
        :items="images"
        :arrows="hasMultipleImages"
        :loop="hasMultipleImages"
        class="w-full"
        :ui="{
          root: 'relative',
          item: 'basis-full',
          prev: 'start-3 rounded-full bg-white/85 shadow-sm backdrop-blur-sm max-md:hidden',
          next: 'end-3 rounded-full bg-white/85 shadow-sm backdrop-blur-sm max-md:hidden',
        }"
        @select="onSelect"
      >
        <button
          type="button"
          class="block aspect-[22/27] w-full cursor-zoom-in overflow-hidden rounded-lg bg-neutral-100"
          :aria-label="`Zoom ${alt} — image ${index + 1}`"
          @pointerdown="onPointerDown"
          @click="openLightbox($event, index)"
        >
          <NuxtImg
            :src="item"
            :alt="`${alt} — ${index + 1}`"
            sizes="100vw md:660px"
            :loading="index === 0 ? 'eager' : 'lazy'"
            :preload="index === 0"
            class="h-full w-full object-contain"
          />
        </button>
      </UCarousel>

      <!-- Dots: mobile only -->
      <div
        v-if="hasMultipleImages"
        class="mt-3 flex justify-center gap-2 md:hidden"
      >
        <button
          v-for="(_, i) in images"
          :key="i"
          type="button"
          class="size-2 rounded-full transition-colors"
          :class="i === selectedIndex ? 'bg-neutral-900' : 'bg-neutral-300'"
          :aria-label="`Go to image ${i + 1}`"
          :aria-current="i === selectedIndex"
          @click="scrollTo(i)"
        />
      </div>

      <!-- Thumbnails: desktop only -->
      <div
        v-if="hasMultipleImages"
        class="mt-3 hidden justify-center gap-2 md:flex"
      >
        <button
          v-for="(img, i) in images"
          :key="i"
          type="button"
          class="aspect-[22/27] w-16 overflow-hidden rounded-md bg-neutral-100 ring-offset-2 transition-all"
          :class="i === selectedIndex ? 'ring-2 ring-neutral-900' : 'opacity-60 hover:opacity-100'"
          :aria-label="`View image ${i + 1}`"
          :aria-current="i === selectedIndex"
          @click="scrollTo(i)"
        >
          <NuxtImg
            :src="img"
            :alt="`${alt} — thumbnail ${i + 1}`"
            width="64"
            sizes="64px"
            loading="lazy"
            class="h-full w-full object-contain"
          />
        </button>
      </div>

      <!-- Fullscreen lightbox: works on desktop and mobile -->
      <UModal
        v-if="lightboxMounted"
        v-model:open="lightboxOpen"
        fullscreen
        :close="false"
        :title="alt"
        :description="$t('commerce.pdp.gallery')"
        :ui="{ content: 'bg-black/95' }"
        @after:leave="lightboxMounted = false"
      >
        <template #content="{ close }">
          <div class="relative flex h-full w-full flex-col">
            <button
              type="button"
              class="absolute end-4 top-4 z-10 flex size-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              :aria-label="$t('common.actions.close')"
              @click="close"
            >
              <UIcon name="i-lucide-x" class="size-5" />
            </button>

            <UCarousel
              v-slot="{ item, index }"
              :items="images"
              :start-index="selectedIndex"
              :arrows="hasMultipleImages"
              :loop="hasMultipleImages"
              class="h-full w-full"
              :ui="{
                root: 'h-full',
                viewport: 'h-full',
                container: 'h-full',
                item: 'basis-full h-full',
                prev: 'start-4 text-white border-white/30 bg-white/10 hover:bg-white/20',
                next: 'end-4 text-white border-white/30 bg-white/10 hover:bg-white/20',
              }"
              @select="onSelect"
            >
              <div class="flex h-full items-center justify-center p-4 md:p-12">
                <NuxtImg
                  :src="item"
                  :alt="`${alt} — ${index + 1}`"
                  sizes="100vw md:1440px"
                  class="lightbox-image h-full w-full object-contain transition-opacity duration-200 ease-out"
                  :class="index === selectedIndex ? 'opacity-100' : 'opacity-0'"
                />
              </div>
            </UCarousel>
          </div>
        </template>
      </UModal>
    </template>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{ images: string[]; alt: string }>()

// UCarousel exposes the (unwrapped) Embla API; we only call scrollTo.
const mainCarousel = useTemplateRef<{
  emblaApi?: { scrollTo: (index: number) => void }
}>('mainCarousel')
const selectedIndex = ref(0)
const lightboxOpen = ref(false)
const lightboxMounted = ref(false)
const hasMultipleImages = computed(() => props.images.length > 1)

watch(() => props.images.join('|'), () => {
  selectedIndex.value = 0
  lightboxOpen.value = false
  mainCarousel.value?.emblaApi?.scrollTo(0)
})
watch(lightboxOpen, (open, wasOpen) => {
  if (!open && wasOpen) scrollTo(selectedIndex.value)
})

// Distance the pointer travelled between press and release. A swipe on the
// carousel still fires a click, so we suppress the lightbox when it was a drag.
const pointerDownPos = { x: 0, y: 0 }
const DRAG_THRESHOLD = 10

function onPointerDown(event: PointerEvent) {
  pointerDownPos.x = event.clientX
  pointerDownPos.y = event.clientY
}

function scrollTo(index: number) {
  mainCarousel.value?.emblaApi?.scrollTo(index)
}

function onSelect(index: number) {
  selectedIndex.value = index
}

function openLightbox(event: MouseEvent, index: number) {
  // detail === 0 is keyboard activation (Enter/Space) — always allow it.
  if (event.detail !== 0) {
    const moved = Math.hypot(event.clientX - pointerDownPos.x, event.clientY - pointerDownPos.y)
    if (moved > DRAG_THRESHOLD) return
  }
  selectedIndex.value = index
  lightboxMounted.value = true
  lightboxOpen.value = true
}
</script>

<style scoped>
@media (prefers-reduced-motion: reduce) {
  .lightbox-image {
    transition: none;
  }
}
</style>
