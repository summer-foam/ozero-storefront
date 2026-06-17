<template>
  <section
    class="relative min-h-screen overflow-hidden bg-[#1a1a1a]"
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
        class="relative flex min-h-screen w-full flex-shrink-0 items-end"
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
          class="absolute inset-0 h-full w-full object-cover opacity-50"
        />
        <div class="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/50 to-transparent" />
        <div class="container relative z-10 pt-8" :class="slides.length > 1 ? 'pb-32' : 'pb-16'">
          <p class="mb-4 text-xs uppercase tracking-[0.2em] text-neutral-400">{{ slide.eyebrow }}</p>
          <h1 class="mb-5 whitespace-pre-line text-4xl font-bold leading-tight tracking-tight text-white md:text-5xl">{{ slide.title }}</h1>
          <p class="mb-8 max-w-md text-sm leading-relaxed text-neutral-400">{{ slide.subtitle }}</p>
          <div class="flex flex-wrap gap-3">
            <NuxtLink
              :to="slide.primaryCta.to"
              class="inline-block bg-white px-8 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-neutral-900 transition-opacity hover:opacity-80"
            >{{ slide.primaryCta.label }}</NuxtLink>
            <NuxtLink
              :to="slide.secondaryCta.to"
              class="inline-block border border-white/50 px-8 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-white transition-opacity hover:opacity-80"
            >{{ slide.secondaryCta.label }}</NuxtLink>
          </div>
        </div>
      </div>
    </div>

    <!-- controls: bottom-right, pinned to the viewport edge, clear of the CTAs; hidden for a single slide -->
    <div v-if="slides.length > 1" class="absolute bottom-8 right-6 z-20 md:right-8">
      <HeroControls
        :current="currentIndex"
        :total="slides.length"
        :is-playing="isPlaying"
        :reduced="reduced"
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
