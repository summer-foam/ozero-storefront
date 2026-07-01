<template>
  <main class="bg-white text-neutral-950">
    <section class="border-b border-neutral-200 bg-neutral-950 text-white">
      <div class="container grid gap-10 py-12 lg:min-h-[680px] lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:py-0">
        <div class="max-w-2xl py-8">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">About OZERO</p>
          <h1 class="mt-5 text-4xl font-semibold leading-none tracking-tight sm:text-5xl lg:text-6xl">
            Engineered for the cold moments people still choose to move through.
          </h1>
          <p class="mt-6 max-w-xl text-base leading-8 text-neutral-300">
            OZERO builds gloves for the everyday crossings between work, weather, family, training, and travel. Our goal is simple: keep hands warm, capable, and ready without making the rest of the day feel complicated.
          </p>
          <div class="mt-8 flex flex-wrap gap-3">
            <NuxtLink
              to="/collections"
              class="inline-flex items-center gap-2 bg-white px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-950 transition hover:bg-neutral-200 active:scale-[0.98]"
            >
              Shop winter gloves
              <UIcon name="i-lucide-arrow-right" class="size-4" />
            </NuxtLink>
            <NuxtLink
              to="/blog"
              class="inline-flex items-center gap-2 border border-white/30 px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:border-white active:scale-[0.98]"
            >
              Read the blog
              <UIcon name="i-lucide-book-open" class="size-4" />
            </NuxtLink>
          </div>
        </div>

        <div class="relative min-h-[360px] overflow-hidden lg:h-full">
          <NuxtImg
            src="/generated/about-hero-winter-gloves.png"
            alt="Gloved hands gripping trekking poles on a snowy mountain trail"
            class="absolute inset-0 h-full w-full object-cover"
            sizes="sm:100vw lg:58vw"
            preload
          />
          <div class="absolute inset-0 bg-gradient-to-r from-neutral-950/30 via-transparent to-transparent" />
        </div>
      </div>
    </section>

    <section class="container grid gap-10 py-16 lg:grid-cols-[0.9fr_1.1fr] lg:py-24">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">Our mission</p>
        <h2 class="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          Make warmth useful, not bulky.
        </h2>
      </div>
      <div class="grid gap-6 text-sm leading-7 text-neutral-600 sm:grid-cols-2">
        <p>
          We design around real hands doing real things: gripping a steering wheel before sunrise, carrying gear across an icy driveway, checking a phone at a trailhead, or finishing a shift when the temperature drops.
        </p>
        <p>
          That means warmth, dexterity, grip, and durability have to work together. Each OZERO glove is built to remove friction from cold-weather routines, so people can stay present in the moment they are already in.
        </p>
      </div>
    </section>

    <section class="bg-neutral-100">
      <div class="container grid gap-10 py-16 lg:grid-cols-2 lg:items-center lg:py-24">
        <div class="relative min-h-[380px] overflow-hidden">
          <NuxtImg
            src="/generated/about-craft-glove-testing.png"
            alt="Winter glove prototype being inspected on a material testing workbench"
            class="absolute inset-0 h-full w-full object-cover"
            sizes="sm:100vw lg:50vw"
          />
        </div>
        <div class="max-w-xl lg:pl-8">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">Craft and testing</p>
          <h2 class="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            Built from material decisions, not marketing claims.
          </h2>
          <p class="mt-5 text-sm leading-7 text-neutral-600">
            Our process starts with the conditions a glove must survive: damp snow, dry cold, repeated flex, abrasive grips, packed bags, and daily wear. From there we tune insulation, lining feel, palm texture, cuff closure, and touchscreen function until the glove feels dependable without demanding attention.
          </p>
          <dl class="mt-8 grid gap-5 sm:grid-cols-3">
            <div v-for="metric in craftMetrics" :key="metric.label" class="border-t border-neutral-300 pt-4">
              <dt class="text-2xl font-semibold tracking-tight">{{ metric.value }}</dt>
              <dd class="mt-1 text-xs uppercase tracking-[0.14em] text-neutral-500">{{ metric.label }}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <section class="container py-16 lg:py-24">
      <div class="max-w-3xl">
        <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">What guides us</p>
        <h2 class="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          Values for products that disappear into better days outside.
        </h2>
      </div>

      <div class="mt-10 grid gap-6 md:grid-cols-3">
        <article
          v-for="value in values"
          :key="value.title"
          class="border border-neutral-200 bg-white p-6"
        >
          <UIcon :name="value.icon" class="size-6 text-brand" />
          <h3 class="mt-5 text-lg font-semibold">{{ value.title }}</h3>
          <p class="mt-3 text-sm leading-7 text-neutral-600">{{ value.body }}</p>
        </article>
      </div>
    </section>

    <section class="border-y border-neutral-200 bg-neutral-950 text-white">
      <div class="container grid gap-8 py-16 md:grid-cols-3 lg:py-20">
        <div class="md:col-span-1">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">How we work</p>
          <h2 class="mt-4 text-3xl font-semibold leading-tight tracking-tight">Small teams, close feedback loops.</h2>
        </div>
        <div class="grid gap-6 md:col-span-2 sm:grid-cols-3">
          <div v-for="step in process" :key="step.title" class="border-t border-white/20 pt-5">
            <p class="text-xs uppercase tracking-[0.16em] text-neutral-400">{{ step.kicker }}</p>
            <h3 class="mt-3 font-semibold">{{ step.title }}</h3>
            <p class="mt-3 text-sm leading-7 text-neutral-300">{{ step.body }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="container py-16 text-center lg:py-24">
      <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">Ready for the next cold day?</p>
      <h2 class="mx-auto mt-4 max-w-3xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
        Find the glove built for your commute, trail, shift, or weekend.
      </h2>
      <div class="mt-8 flex flex-wrap justify-center gap-3">
        <NuxtLink
          to="/collections"
          class="inline-flex items-center gap-2 bg-neutral-950 px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-neutral-800 active:scale-[0.98]"
        >
          Shop OZERO
          <UIcon name="i-lucide-arrow-right" class="size-4" />
        </NuxtLink>
        <NuxtLink
          to="/blog"
          class="inline-flex items-center gap-2 border border-neutral-300 px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-950 transition hover:border-neutral-950 active:scale-[0.98]"
        >
          Explore cold-weather guides
          <UIcon name="i-lucide-book-open" class="size-4" />
        </NuxtLink>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
const craftMetrics = [
  { value: '4-season', label: 'Use cases' },
  { value: 'Grip-first', label: 'Palm design' },
  { value: 'Daily', label: 'Durability target' },
]

const values = [
  {
    icon: 'i-lucide-flame-kindling',
    title: 'Warmth without bulk',
    body: 'Insulation has to protect without turning simple movement into a compromise.',
  },
  {
    icon: 'i-lucide-hand',
    title: 'Grip you can trust',
    body: 'Palms, fingers, and closures are tuned for control across tools, poles, phones, bags, and steering wheels.',
  },
  {
    icon: 'i-lucide-shield-check',
    title: 'Dependable daily wear',
    body: 'Materials are selected for repeated flex, abrasion, packing, and the small rough edges of everyday use.',
  },
]

const process = [
  {
    kicker: '01',
    title: 'Observe the routine',
    body: 'We start with the jobs people need their hands to keep doing in cold conditions.',
  },
  {
    kicker: '02',
    title: 'Tune the material stack',
    body: 'Shell, lining, insulation, and grip surfaces are balanced for warmth, dexterity, and care.',
  },
  {
    kicker: '03',
    title: 'Refine by use',
    body: 'Feedback from daily wear shapes the next pattern, closure, lining, and palm decision.',
  },
]

useSeoMeta({
  title: 'About OZERO - Gloves Built for Warmth, Grip, and Daily Motion',
  description: 'Learn how OZERO designs winter gloves around warmth, grip, durability, and real cold-weather routines.',
  ogTitle: 'About OZERO',
  ogDescription: 'OZERO builds gloves for warmth, grip, durability, and everyday cold-weather movement.',
  ogImage: '/generated/about-hero-winter-gloves.png',
})
</script>
