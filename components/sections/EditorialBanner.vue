<template>
  <section class="bg-neutral-100">
    <div class="grid grid-cols-1 md:grid-cols-2">
      <div class="relative min-h-64 overflow-hidden md:min-h-[480px]">
        <NuxtImg
          v-if="imageSrc"
          :src="imageSrc"
          :alt="imageAlt"
          class="absolute inset-0 h-full w-full object-cover"
        />
        <div v-else class="absolute inset-0 bg-gradient-to-br from-neutral-200 to-neutral-300" />
      </div>
      <div class="flex flex-col justify-center px-8 py-12 md:px-16">
        <p class="mb-4 text-xs uppercase tracking-[0.2em] text-neutral-600">{{ eyebrow }}</p>
        <h2 class="mb-5 whitespace-pre-line text-3xl font-bold leading-tight tracking-tight">{{ title }}</h2>
        <p class="mb-8 text-sm leading-relaxed text-neutral-600">{{ body }}</p>
        <NuxtLinkLocale
          :to="cta.to"
          :aria-label="cta.ariaLabel"
          class="inline-block self-start bg-neutral-900 px-8 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-white transition-opacity hover:opacity-80"
        >{{ cta.label }}</NuxtLinkLocale>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  eyebrow: string
  title: string
  body: string
  cta: { label: string; to: string; ariaLabel?: string }
  imageAlt: string
  imageSrc?: string
}>()
</script>
