<template>
  <section
    class="relative min-h-screen overflow-hidden bg-neutral-900"
    aria-roledescription="carousel"
    :aria-label="$t('copy.heroBanner_qgbzp9')"
  >
    <!-- horizontal sliding track -->
    <div
      class="flex h-full min-h-screen"
      :class="reduced || noTransition ? '' : 'transition-transform duration-700 ease-[cubic-bezier(0.4,0,0.2,1)]'"
      :style="{ transform: `translateX(-${currentIndex * 100}%)` }"
      @transitionend="onTransitionEnd"
    >
      <div
        v-for="(slide, i) in displaySlides"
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
            <NuxtLinkLocale
              :to="slide.primaryCta.to"
              class="inline-block bg-white px-8 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-neutral-900 transition-colors hover:bg-neutral-100"
            >{{ slide.primaryCta.label }}</NuxtLinkLocale>
            <NuxtLinkLocale
              :to="slide.secondaryCta.to"
              class="inline-block border border-white/50 px-8 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-white transition-colors hover:bg-white hover:text-neutral-900"
            >{{ slide.secondaryCta.label }}</NuxtLinkLocale>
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

// Append a clone of the first slide so the track can keep moving forward past
// the last real slide. When it lands on the clone (index === slides.length) we
// snap back to the real first slide with no transition — the eye never sees the
// rewind, so the loop reads as continuous (last → first).
const hasLoop = computed(() => props.slides.length > 1)
const displaySlides = computed(() =>
  hasLoop.value ? [...props.slides, props.slides[0]!] : props.slides,
)

const currentIndex = ref(0)
const isPlaying = ref(true)
const reduced = ref(false)
const noTransition = ref(false)
let timer: ReturnType<typeof setInterval> | null = null

function stop() {
  if (timer) { clearInterval(timer); timer = null }
}

function start() {
  stop()
  if (reduced.value || !hasLoop.value) return
  timer = setInterval(advance, DURATION)
}

// Re-enable the transition after a no-transition snap. Two rAFs guarantee the
// browser has painted the snapped position before transitions come back, so the
// subsequent move animates instead of jumping.
function reenableTransition() {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => { noTransition.value = false })
  })
}

function advance() {
  if (reduced.value) {
    currentIndex.value = (currentIndex.value + 1) % props.slides.length
    return
  }
  // Already on the clone — wait for onTransitionEnd to snap us back to the real
  // first slide before accepting another step. Without this guard, rapid clicks
  // push the index past the clone into empty track space, which renders a blank
  // frame that never recovers (the old === check below would also miss it).
  if (currentIndex.value >= props.slides.length) return
  // Step forward; may land on the clone at index === slides.length.
  currentIndex.value += 1
}

function onTransitionEnd(event: TransitionEvent) {
  // Only react to the track's own transform animation, not transitionend events
  // bubbling up from child elements (e.g. CTA hover colour transitions).
  if (event.propertyName !== 'transform') return
  // >= (not ===) so we still recover if the index ever overshoots the clone.
  if (currentIndex.value >= props.slides.length) {
    noTransition.value = true
    currentIndex.value = 0
    reenableTransition()
  }
}

function next() {
  advance()
  if (isPlaying.value) start()
}

function prev() {
  if (reduced.value) {
    currentIndex.value = (currentIndex.value - 1 + props.slides.length) % props.slides.length
    if (isPlaying.value) start()
    return
  }
  if (currentIndex.value === 0) {
    // Jump (no transition) to the clone position — visually identical to the
    // first slide — then animate back to the real last slide for a seamless
    // backward wrap.
    noTransition.value = true
    currentIndex.value = props.slides.length
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        noTransition.value = false
        currentIndex.value = props.slides.length - 1
      })
    })
  } else {
    currentIndex.value -= 1
  }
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
