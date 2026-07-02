<template>
  <main class="min-h-[100dvh] bg-neutral-50">
    <div class="grid min-h-[100dvh] lg:grid-cols-[minmax(0,0.95fr)_minmax(460px,1fr)]">
      <section class="order-2 relative isolate h-44 overflow-hidden bg-neutral-950 sm:h-56 lg:order-1 lg:h-auto">
        <NuxtImg
          v-if="imageSrc"
          :src="imageSrc"
          alt=""
          aria-hidden="true"
          class="absolute inset-0 h-full w-full object-cover"
          sizes="sm:100vw lg:50vw"
        />
        <div class="absolute inset-0 bg-gradient-to-br from-neutral-950/95 via-neutral-950/72 to-neutral-900/28" />
        <div class="relative flex h-full flex-col justify-end p-6 text-white sm:p-8 lg:p-12">
          <UButton
            icon="i-lucide-arrow-left"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="Go back"
            class="mb-auto -ml-2 w-fit origin-left scale-110 bg-white text-neutral-900 hover:bg-white/90"
            @click="goBack"
          >
            Back
          </UButton>
          <p class="text-xs font-medium uppercase tracking-[0.18em] text-white/58">{{ eyebrow }}</p>
          <h1 class="mt-3 max-w-xl text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
            {{ title }}
          </h1>
          <p class="mt-4 max-w-md text-sm leading-6 text-white/72 sm:text-base">
            {{ description }}
          </p>
        </div>
      </section>

      <section class="order-1 flex min-h-[calc(100dvh-11rem)] items-center bg-white px-5 py-10 sm:px-8 lg:order-2 lg:min-h-[100dvh] lg:px-12">
        <div class="mx-auto w-full max-w-md">
          <slot />
        </div>
      </section>
    </div>
  </main>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  eyebrow: string
  title: string
  description: string
  imageSrc?: string
}>(), {
  imageSrc: '/generated/about-hero-winter-gloves.png',
})

const router = useRouter()

function goBack() {
  // Prefer real history; fall back to home when opened directly (no referrer in stack).
  if (window.history.length > 1) {
    router.back()
  }
  else {
    router.push('/')
  }
}
</script>
