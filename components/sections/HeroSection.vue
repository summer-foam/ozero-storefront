<template>
  <section
    class="relative min-h-screen overflow-hidden bg-neutral-900"
    aria-roledescription="carousel"
    aria-label="Hero banner"
  >
    <!-- horizontal sliding track -->
    <div
      class="flex h-full min-h-screen"
      :class="reduced ? '' : 'transition-transform duration-700 ease-[cubic-bezier(0.4,0,0.2,1)]'"
      :style="{ transform: `translateX(-${currentIndex * 100}%)` }"
    >
      <div
        v-for="(slide, i) in slides"
        :key="i"
        class="relative flex min-h-screen w-full flex-shrink-0 items-center"
        :inert="i !== currentIndex"
        :aria-hidden="i !== currentIndex"
      >
        <NuxtImg
          v-if="slide.imageSrc"
          :src="slide.imageSrc"
          alt=""
          aria-hidden="true"
          :loading="i === 0 ? 'eager' : 'lazy'"
          :preload="i === 0"
          class="absolute inset-0 h-full w-full object-cover"
        />
        <!-- Readability scrims for the vertically-centred, left-aligned content.
             The photo stays at full opacity; darkening is steered to where the
             overlays sit. Top: a short band behind the transparent header. Main:
             a left-to-right gradient that anchors the text column while the right
             of the photo stays vivid — desktop fades fully to clear; mobile keeps
             a light floor on the right since the text spans wider there. -->
        <div class="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/50 to-transparent" />
        <div class="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/30 lg:via-black/25 lg:to-transparent" />
        <div class="container relative z-10 py-8 [&_:where(p,h1)]:[text-shadow:0_1px_12px_rgb(0_0_0/0.55)]">
          <p class="mb-4 text-xs uppercase tracking-[0.2em] text-neutral-200">{{ slide.eyebrow }}</p>
          <!-- Only the active slide carries the page <h1>; off-screen slides render
               as <p> so the document never exposes multiple h1s. -->
          <component
            :is="i === currentIndex ? 'h1' : 'p'"
            class="mb-5 whitespace-pre-line text-4xl font-bold leading-tight tracking-tight text-white md:text-5xl"
          >{{ slide.title }}</component>
          <p class="mb-8 max-w-md text-sm leading-relaxed text-neutral-100">{{ slide.subtitle }}</p>
          <div class="flex flex-wrap gap-3">
            <NuxtLink
              :to="slide.primaryCta.to"
              class="inline-block bg-white px-8 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-neutral-900 transition-colors hover:bg-neutral-100"
            >{{ slide.primaryCta.label }}</NuxtLink>
            <NuxtLink
              :to="slide.secondaryCta.to"
              class="inline-block border border-white/50 px-8 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-white transition-colors hover:bg-white hover:text-neutral-900"
            >{{ slide.secondaryCta.label }}</NuxtLink>
          </div>
        </div>
      </div>
    </div>

    <!-- controls: bottom-right, pinned to the viewport edge, clear of the CTAs; hidden for a single slide -->
    <div v-if="slides.length > 1" class="absolute bottom-8 right-6 z-20 md:right-8">
      <HeroControls
        :is-playing="isPlaying"
        @prev="prev"
        @next="next"
        @toggle="toggle"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { HomeHero } from '~~/types/cms-section'

const DURATION = 6000

const props = defineProps<{ slides: HomeHero[] }>()

const currentIndex = ref(0)
const isPlaying = ref(true)
const reduced = ref(false)
let timer: ReturnType<typeof setInterval> | null = null

function stop() {
  if (timer) { clearInterval(timer); timer = null }
}

function start() {
  stop()
  if (reduced.value || props.slides.length <= 1) return
  timer = setInterval(() => {
    currentIndex.value = (currentIndex.value + 1) % props.slides.length
  }, DURATION)
}

function next() {
  currentIndex.value = (currentIndex.value + 1) % props.slides.length
  if (isPlaying.value) start()
}

function prev() {
  currentIndex.value = (currentIndex.value - 1 + props.slides.length) % props.slides.length
  if (isPlaying.value) start()
}

function toggle() {
  isPlaying.value = !isPlaying.value
  if (isPlaying.value) start()
  else stop()
}

onMounted(() => {
  reduced.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduced.value) isPlaying.value = false
  else start()
})

onBeforeUnmount(stop)
</script>
