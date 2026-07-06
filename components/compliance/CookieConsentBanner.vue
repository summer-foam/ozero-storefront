<template>
  <section
    v-if="needsConsentBanner"
    class="fixed inset-x-0 bottom-0 z-[80] border-t border-neutral-200 bg-white shadow-[0_-12px_40px_rgba(15,15,15,0.12)]"
    aria-labelledby="cookie-consent-title"
  >
    <div class="container flex flex-col gap-5 py-5 lg:flex-row lg:items-center lg:justify-between">
      <div class="max-w-3xl">
        <p id="cookie-consent-title" class="text-sm font-semibold text-neutral-950">
          We use cookies to improve your experience
        </p>
        <p class="mt-2 text-sm leading-6 text-neutral-600">
          OZERO uses necessary cookies for core storefront features. With your permission, we also use preferences,
          analytics, and marketing technologies. You can accept all, reject non-essential cookies, or manage choices.
        </p>
        <div class="mt-3 flex flex-wrap gap-3 text-xs font-medium text-neutral-600">
          <NuxtLink to="/policies/cookies" class="underline underline-offset-4 transition hover:text-neutral-950">
            Cookie Policy
          </NuxtLink>
          <NuxtLink to="/policies/privacy" class="underline underline-offset-4 transition hover:text-neutral-950">
            Privacy Policy
          </NuxtLink>
        </div>
      </div>

      <div class="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
        <button
          type="button"
          class="rounded-full border border-neutral-300 px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-950 transition hover:border-neutral-950"
          @click="openPreferenceCenter"
        >
          Manage preferences
        </button>
        <button
          type="button"
          class="rounded-full border border-neutral-300 px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-950 transition hover:border-neutral-950"
          @click="rejectNonEssential"
        >
          Reject non-essential
        </button>
        <button
          type="button"
          class="rounded-full bg-neutral-950 px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:bg-neutral-700"
          @click="acceptAll"
        >
          Accept all
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
const {
  needsConsentBanner,
  acceptAll,
  rejectNonEssential,
  openPreferenceCenter,
} = useCookieConsent()
</script>
