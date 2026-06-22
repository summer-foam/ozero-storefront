<template>
  <div
    class="flex snap-x snap-mandatory gap-2 overflow-x-auto md:grid md:grid-cols-2 md:overflow-visible"
  >
    <div
      v-for="(src, index) in images"
      :key="index"
      class="w-full shrink-0 basis-full snap-start overflow-hidden bg-neutral-100 md:basis-auto"
    >
      <NuxtImg
        :src="src"
        :alt="`${alt} — ${index + 1}`"
        sizes="(min-width: 768px) 50vw, 100vw"
        class="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
      />
    </div>
    <div v-if="!images.length" class="aspect-[3/4] w-full bg-neutral-100 md:col-span-2" />
  </div>
</template>

<script setup lang="ts">
defineProps<{ images: string[]; alt: string }>()
</script>
