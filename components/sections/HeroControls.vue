<template>
  <div class="flex items-center gap-6" aria-roledescription="carousel">
    <!-- satisfyrunning-style thin slider-counter with progress fill -->
    <div class="flex items-center gap-3 text-xs tabular-nums text-white/80" aria-live="polite">
      <span>{{ pad(current + 1) }}</span>
      <span class="relative block h-px w-16 overflow-hidden bg-white/30 sm:w-24">
        <span
          v-if="reduced"
          class="absolute inset-y-0 left-0 bg-white"
          :style="{ width: staticFill }"
        />
        <span
          v-else
          :key="current"
          class="absolute inset-y-0 left-0 bg-white"
          :style="{ animation: `hero-fill ${DURATION}ms linear forwards`, animationPlayState: isPlaying ? 'running' : 'paused' }"
        />
      </span>
      <span>{{ pad(total) }}</span>
    </div>

    <!-- connected prev / play-pause / next pill -->
    <div class="flex items-center rounded-full border border-white/30">
      <button type="button" class="px-3 py-2 text-white/80 transition-colors hover:text-white" aria-label="Previous slide" @click="emit('prev')">
        <UIcon name="i-lucide-chevron-left" class="size-4" />
      </button>
      <button type="button" class="border-l border-white/30 px-3 py-2 text-white/80 transition-colors hover:text-white" :aria-label="isPlaying ? 'Pause' : 'Play'" @click="emit('toggle')">
        <UIcon :name="isPlaying ? 'i-lucide-pause' : 'i-lucide-play'" class="size-4" />
      </button>
      <button type="button" class="border-l border-white/30 px-3 py-2 text-white/80 transition-colors hover:text-white" aria-label="Next slide" @click="emit('next')">
        <UIcon name="i-lucide-chevron-right" class="size-4" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
const DURATION = 6000

const props = defineProps<{
  current: number
  total: number
  isPlaying: boolean
  reduced: boolean
}>()

const emit = defineEmits<{ prev: []; next: []; toggle: [] }>()

const pad = (n: number) => String(n).padStart(2, '0')
const staticFill = computed(() => `${((props.current + 1) / Math.max(props.total, 1)) * 100}%`)
</script>
