<template>
  <main class="bg-white text-neutral-950">
    <section class="border-b border-neutral-200 bg-neutral-950 text-white">
      <div class="container grid gap-10 py-12 lg:min-h-[680px] lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:py-0">
        <div class="max-w-2xl py-8">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{{ $t('content.pages.about') }}</p>
          <h1 class="mt-5 text-4xl font-semibold leading-none tracking-tight sm:text-5xl lg:text-6xl">
            {{ $t('copy.engineeredForTheColdMomentsPeopleStillChoose_8cm9fd') }}
          </h1>
          <p class="mt-6 max-w-xl text-base leading-8 text-neutral-300">
            {{ $t('copy.ozeroBuildsGlovesForTheEverydayCrossingsBetween_vkj8wf') }}
          </p>
          <div class="mt-8 flex flex-wrap gap-3">
            <NuxtLinkLocale
              to="/"
              class="inline-flex items-center gap-2 bg-white px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-950 transition hover:bg-neutral-200 active:scale-[0.98]"
            >
              {{ $t('copy.shopWinterGloves_lc31ds') }}
              <UIcon name="i-lucide-arrow-right" class="size-4" />
            </NuxtLinkLocale>
            <NuxtLinkLocale
              to="/blog"
              class="inline-flex items-center gap-2 border border-white/30 px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:border-white active:scale-[0.98]"
            >
              {{ $t('copy.readTheBlog_1xfotue') }}
              <UIcon name="i-lucide-book-open" class="size-4" />
            </NuxtLinkLocale>
          </div>
        </div>

        <div class="relative min-h-[360px] overflow-hidden lg:h-full">
          <NuxtImg
            src="/generated/about-hero-winter-gloves.png"
            :alt="$t('copy.glovedHandsGrippingTrekkingPolesOnASnowy_i4u0xt')"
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
        <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ $t('copy.ourMission_1lsntyj') }}</p>
        <h2 class="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          {{ $t('copy.makeWarmthUsefulNotBulky_u5rluy') }}
        </h2>
      </div>
      <div class="grid gap-6 text-sm leading-7 text-neutral-600 sm:grid-cols-2">
        <p>
          {{ $t('copy.weDesignAroundRealHandsDoingRealThings_j902p2') }}
        </p>
        <p>
          {{ $t('copy.thatMeansWarmthDexterityGripAndDurabilityHave_1k7h2yr') }}
        </p>
      </div>
    </section>

    <section class="bg-neutral-100">
      <div class="container grid gap-10 py-16 lg:grid-cols-2 lg:items-center lg:py-24">
        <div class="relative min-h-[380px] overflow-hidden">
          <NuxtImg
            src="/generated/about-craft-glove-testing.png"
            :alt="$t('copy.winterGlovePrototypeBeingInspectedOnAMaterial_1i3vzfz')"
            class="absolute inset-0 h-full w-full object-cover"
            sizes="sm:100vw lg:50vw"
          />
        </div>
        <div class="max-w-xl lg:pl-8">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ $t('copy.craftAndTesting_lymqio') }}</p>
          <h2 class="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            {{ $t('copy.builtFromMaterialDecisionsNotMarketingClaims_uk5hm3') }}
          </h2>
          <p class="mt-5 text-sm leading-7 text-neutral-600">
            {{ $t('copy.ourProcessStartsWithTheConditionsAGlove_1jn920z') }}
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
        <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ $t('copy.whatGuidesUs_18hnr7o') }}</p>
        <h2 class="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          {{ $t('copy.valuesForProductsThatDisappearIntoBetterDays_qxrgye') }}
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
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{{ $t('copy.howWeWork_r0kaso') }}</p>
          <h2 class="mt-4 text-3xl font-semibold leading-tight tracking-tight">{{ $t('copy.smallTeamsCloseFeedbackLoops_19g0gk4') }}</h2>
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
      <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ $t('copy.readyForTheNextColdDay_1tw96qs') }}</p>
      <h2 class="mx-auto mt-4 max-w-3xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
        {{ $t('copy.findTheGloveBuiltForYourCommuteTrail_tjh5d4') }}
      </h2>
      <div class="mt-8 flex flex-wrap justify-center gap-3">
        <NuxtLinkLocale
          to="/"
          class="inline-flex items-center gap-2 bg-neutral-950 px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-neutral-800 active:scale-[0.98]"
        >
          {{ $t('copy.shopOzero_773lym') }}
          <UIcon name="i-lucide-arrow-right" class="size-4" />
        </NuxtLinkLocale>
        <NuxtLinkLocale
          to="/blog"
          class="inline-flex items-center gap-2 border border-neutral-300 px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-950 transition hover:border-neutral-950 active:scale-[0.98]"
        >
          {{ $t('copy.exploreColdWeatherGuides_lyce6g') }}
          <UIcon name="i-lucide-book-open" class="size-4" />
        </NuxtLinkLocale>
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
