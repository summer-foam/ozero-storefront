<template>
  <div class="w-full max-w-[660px]">
    <!-- Empty state: keep layout stable with the same 660:810 ratio box -->
    <div
      v-if="!images.length"
      class="aspect-[22/27] w-full overflow-hidden rounded-lg bg-neutral-100"
    />

    <UCarousel
      v-else
      v-slot="{ item, index }"
      :items="images"
      :arrows="images.length > 1"
      :loop="images.length > 1"
      class="w-full"
      :ui="{
        root: 'relative',
        item: 'basis-full',
        prev: 'start-3 rounded-full bg-white/85 shadow-sm backdrop-blur-sm',
        next: 'end-3 rounded-full bg-white/85 shadow-sm backdrop-blur-sm',
      }"
    >
      <div class="aspect-[22/27] w-full overflow-hidden rounded-lg bg-neutral-100">
        <NuxtImg
          :src="item"
          :alt="`${alt} — ${index + 1}`"
          sizes="(min-width: 768px) 660px, 100vw"
          :loading="index === 0 ? 'eager' : 'lazy'"
          :preload="index === 0"
          class="h-full w-full object-cover"
        />
      </div>
    </UCarousel>
  </div>
</template>

<script setup lang="ts">
defineProps<{ images: string[]; alt: string }>()
</script>
