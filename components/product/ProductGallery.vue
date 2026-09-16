<script setup lang="ts">
const props = defineProps<{ images: string[]; alt: string }>()
const rail = useTemplateRef<HTMLElement>('rail')
const desktop = useMediaQuery('(min-width: 901px)')
const selectedIndex = ref(0)
const zoomedIndex = ref<number | null>(null)
const zoomOrigin = ref('50% 50%')
const lightboxOpen = ref(false)
const lightboxMounted = ref(false)
const pointerDownPos = { x: 0, y: 0 }
const hasMultipleImages = computed(() => props.images.length > 1)
function onPointerDown(event: PointerEvent) {
  pointerDownPos.x = event.clientX
  pointerDownPos.y = event.clientY
}
function openImage(event: MouseEvent, index: number) {
  if (event.detail !== 0 && Math.hypot(event.clientX - pointerDownPos.x, event.clientY - pointerDownPos.y) > 10) return
  selectedIndex.value = index
  if (desktop.value) {
    zoomOrigin.value = '50% 50%'
    zoomedIndex.value = zoomedIndex.value === index ? null : index
  } else {
    lightboxMounted.value = true
    lightboxOpen.value = true
  }
}
function moveZoom(event: PointerEvent, index: number) {
  if (zoomedIndex.value !== index || !desktop.value) return
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  zoomOrigin.value = `${(event.clientX - rect.left) / rect.width * 100}% ${(event.clientY - rect.top) / rect.height * 100}%`
}
function onScroll() {
  if (!rail.value || desktop.value) return
  selectedIndex.value = Math.round(rail.value.scrollLeft / (rail.value.clientWidth + 4))
}
function scrollTo(index: number) {
  rail.value?.scrollTo?.({ left: index * (rail.value.clientWidth + 4), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
}
function onSelect(index: number) { selectedIndex.value = index }
watch(() => props.images.join('|'), () => {
  selectedIndex.value = 0
  zoomedIndex.value = null
  lightboxOpen.value = false
  rail.value?.scrollTo?.({ left: 0, behavior: 'instant' })
})
watch(desktop, () => { zoomedIndex.value = null; lightboxOpen.value = false })
watch(lightboxOpen, (open, wasOpen) => { if (!open && wasOpen && !desktop.value) scrollTo(selectedIndex.value) })
</script>

<template>
  <div class="product-gallery">
    <div v-if="!images.length" class="aspect-[4/5] w-full bg-neutral-100" />
    <template v-else>
      <div ref="rail" class="product-gallery__rail" :class="{ 'product-gallery__rail--single': !hasMultipleImages }" role="group" :aria-label="$t('commerce.pdp.gallery')" @scroll.passive="onScroll">
        <button
          v-for="(item, index) in images" :key="`${item}-${index}`" type="button"
          class="product-gallery__image" :class="{ 'is-zoomed': zoomedIndex === index }"
          :aria-label="`${zoomedIndex === index ? 'Zoom out' : 'Zoom'} ${alt} — image ${index + 1}`"
          :aria-pressed="desktop ? zoomedIndex === index : undefined"
          @pointerdown="onPointerDown" @pointermove="moveZoom($event, index)"
          @click="openImage($event, index)" @keydown.esc="zoomedIndex = null"
        >
          <NuxtImg
:src="item" :alt="`${alt} — ${index + 1}`" sizes="100vw md:50vw lg:33vw"
            :loading="index === 0 ? 'eager' : 'lazy'" :preload="index === 0"
            class="h-full w-full object-cover" :style="zoomedIndex === index ? { transform: 'scale(2)', transformOrigin: zoomOrigin } : undefined" />
        </button>
      </div>
      <div v-if="hasMultipleImages" class="product-gallery__progress">
        <button
v-for="(_, index) in images" :key="index" type="button"
          :aria-label="`Go to image ${index + 1}`" :aria-current="index === selectedIndex ? 'true' : undefined"
          @click="scrollTo(index)"><span :class="{ active: index === selectedIndex }" /></button>
      </div>
      <UModal
v-if="lightboxMounted" v-model:open="lightboxOpen" fullscreen :close="false"
        :title="alt" :description="$t('commerce.pdp.gallery')" :ui="{ content: 'bg-white' }" @after:leave="lightboxMounted = false">
        <template #content="{ close }">
          <div class="relative flex h-full w-full flex-col bg-white text-[#333]">
            <button
type="button" class="absolute right-2 top-2 z-10 flex size-11 items-center justify-center bg-white/90"
              :aria-label="$t('common.actions.close')" @click="close"><UIcon name="i-lucide-x" class="size-5" /></button>
            <UCarousel
v-slot="{ item, index }" :items="images" :start-index="selectedIndex" :arrows="hasMultipleImages"
              class="h-full w-full" :ui="{ root: 'h-full', viewport: 'h-full', container: 'h-full', item: 'basis-full h-full', prev: 'start-2 bg-white/80 text-neutral-800', next: 'end-2 bg-white/80 text-neutral-800' }" @select="onSelect">
              <div class="flex h-full items-center justify-center py-16">
                <NuxtImg
:src="item" :alt="`${alt} — ${index + 1}`" sizes="100vw md:1440px"
                  class="lightbox-image h-full w-full object-contain transition-opacity duration-200 motion-reduce:transition-none"
                  :class="index === selectedIndex ? 'opacity-100' : 'opacity-0'" />
              </div>
            </UCarousel>
          </div>
        </template>
      </UModal>
    </template>
  </div>
</template>

<style scoped>
.product-gallery { min-width: 0; }
.product-gallery__rail { display: flex; gap: 4px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
.product-gallery__rail::-webkit-scrollbar { display: none; }
.product-gallery__image { position: relative; display: block; flex: 0 0 100%; width: 100%; aspect-ratio: 4/5; overflow: hidden; scroll-snap-align: start; background: #f3f3f3; cursor: zoom-in; }
.product-gallery__image:focus-visible { outline: 2px solid #333; outline-offset: -3px; }
.product-gallery__image.is-zoomed { cursor: zoom-out; }
.product-gallery__progress { display: flex; padding: 0 4px; }
.product-gallery__progress button { flex: 1; padding-block: 10px; }
.product-gallery__progress span { display: block; height: 3px; background: #ddd; }
.product-gallery__progress span.active { background: #666; }
@media (min-width: 901px) {
  .product-gallery__rail { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); overflow: hidden; }
  .product-gallery__progress { display: none; }
  .product-gallery__rail--single { grid-template-columns: 1fr; }
  .product-gallery__rail--single .product-gallery__image { aspect-ratio: 1/1; }
}
</style>
