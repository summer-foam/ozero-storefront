<template>
  <section class="relative flex min-h-screen items-end bg-[#1a1a1a]">
    <NuxtImg
      v-if="imageSrc"
      :src="imageSrc"
      alt=""
      aria-hidden="true"
      class="absolute inset-0 h-full w-full object-cover opacity-50"
    />
    <div class="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/50 to-transparent" />
    <div class="container relative z-10 pb-16 pt-8">
      <p class="mb-4 text-xs uppercase tracking-[0.2em] text-neutral-400">{{ eyebrow }}</p>
      <h1 class="mb-5 whitespace-pre-line text-4xl font-bold leading-tight tracking-tight text-white md:text-5xl">{{ title }}</h1>
      <p class="mb-8 max-w-md text-sm leading-relaxed text-neutral-400">{{ subtitle }}</p>
      <div class="flex flex-wrap gap-3">
        <NuxtLink
          :to="primaryCta.to"
          class="inline-block bg-white px-8 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-900 transition-opacity hover:opacity-80"
        >{{ primaryCta.label }}</NuxtLink>
        <NuxtLink
          :to="secondaryCta.to"
          class="inline-block border border-white/50 px-8 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-opacity hover:opacity-80"
        >{{ secondaryCta.label }}</NuxtLink>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  eyebrow: string
  title: string
  subtitle: string
  primaryCta: { label: string; to: string }
  secondaryCta: { label: string; to: string }
  imageSrc?: string
}>()
</script>
