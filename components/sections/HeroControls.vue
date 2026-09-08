<template>
  <div class="flex items-center gap-3">
    <!-- lululemon-style standalone play/pause button -->
    <button
      type="button"
      class="flex size-11 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition-colors hover:bg-black/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      :aria-label="isPlaying ? 'Pause' : 'Play'"
      @click="emit('toggle')"
    >
      <UIcon :name="isPlaying ? 'i-lucide-pause' : 'i-lucide-play'" class="size-4" />
    </button>

    <!-- prev / next arrow pill -->
    <div class="flex items-center rounded-full bg-black/40 backdrop-blur-sm">
      <button
        type="button"
        class="flex size-11 items-center justify-center rounded-full text-white transition-colors hover:bg-black/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        :aria-label="$t('copy.previousSlide_102kipp')"
        @click="emit('prev')"
      >
        <UIcon name="i-lucide-arrow-left" class="size-4" />
      </button>
      <button
        type="button"
        class="flex size-11 items-center justify-center rounded-full text-white transition-colors hover:bg-black/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        :aria-label="$t('copy.nextSlide_1g4x8fx')"
        @click="emit('next')"
      >
        <UIcon name="i-lucide-arrow-right" class="size-4" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ isPlaying: boolean }>()

const emit = defineEmits<{ prev: []; next: []; toggle: [] }>()
</script>
