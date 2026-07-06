<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-200"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition-opacity duration-200"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isPreferenceCenterOpen"
        class="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-preferences-title"
      >
        <div ref="panelRef" class="max-h-[90vh] w-full max-w-2xl overflow-y-auto bg-white p-6 shadow-2xl sm:p-8">
          <div class="flex items-start justify-between gap-6">
            <div>
              <p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Privacy choices</p>
              <h2 id="privacy-preferences-title" class="mt-2 text-2xl font-semibold tracking-tight text-neutral-950">
                Cookie Preferences
              </h2>
              <p class="mt-3 text-sm leading-6 text-neutral-600">
                Choose which optional technologies OZERO may use. Strictly necessary cookies are always on because
                they keep the storefront, cart, checkout, and consent record working.
              </p>
            </div>
            <button
              type="button"
              class="flex size-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 transition hover:bg-neutral-200"
              aria-label="Close cookie preferences"
              @click="closePreferenceCenter"
            >
              <UIcon name="i-lucide-x" class="size-4 text-neutral-600" />
            </button>
          </div>

          <div class="mt-6 space-y-4">
            <div
              v-for="category in consentCategoryDetails"
              :key="category.key"
              class="border border-neutral-200 p-4"
            >
              <div class="flex items-start justify-between gap-5">
                <div>
                  <h3 class="text-sm font-semibold text-neutral-950">{{ category.title }}</h3>
                  <p class="mt-1 text-sm leading-6 text-neutral-600">{{ category.description }}</p>
                </div>
                <label
                  class="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-neutral-950"
                  :for="`cookie-category-${category.key}`"
                >
                  <input
                    :id="`cookie-category-${category.key}`"
                    v-model="draft[category.key]"
                    type="checkbox"
                    class="size-4 accent-neutral-950"
                    :disabled="category.required || (category.key === 'marketing' && doNotSellOrShareDraft)"
                  >
                  <span>{{ category.required ? 'Always on' : 'On' }}</span>
                </label>
              </div>
            </div>

            <div class="border border-neutral-200 bg-neutral-100 p-4">
              <div class="flex items-start justify-between gap-5">
                <div>
                  <h3 class="text-sm font-semibold text-neutral-950">Do Not Sell or Share My Personal Information</h3>
                  <p class="mt-1 text-sm leading-6 text-neutral-600">
                    Use this control to opt out of sale, sharing, targeted advertising, or similar marketing uses where
                    applicable law provides that right. Turning it on disables marketing technologies.
                  </p>
                </div>
                <label class="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-neutral-950" for="do-not-sell-share">
                  <input
                    id="do-not-sell-share"
                    v-model="doNotSellOrShareDraft"
                    type="checkbox"
                    class="size-4 accent-neutral-950"
                  >
                  <span>Opt out</span>
                </label>
              </div>
            </div>
          </div>

          <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              class="rounded-full border border-neutral-300 px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-950 transition hover:border-neutral-950"
              @click="rejectNonEssential"
            >
              Reject non-essential
            </button>
            <button
              type="button"
              class="rounded-full border border-neutral-300 px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-950 transition hover:border-neutral-950"
              @click="acceptAll"
            >
              Accept all
            </button>
            <button
              type="button"
              class="rounded-full bg-neutral-950 px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:bg-neutral-700"
              @click="saveDraft"
            >
              Save choices
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { consentCategoryDetails } from '~~/config/consent'
import type { ConsentCategoryState } from '~~/types/consent'

const {
  isPreferenceCenterOpen,
  categories,
  doNotSellOrShare,
  acceptAll,
  rejectNonEssential,
  savePreferences,
  closePreferenceCenter,
} = useCookieConsent()

const panelRef = ref<HTMLElement | null>(null)
const draft = reactive<ConsentCategoryState>({
  necessary: true,
  preferences: false,
  analytics: false,
  marketing: false,
})
const doNotSellOrShareDraft = ref(false)
let previouslyFocused: HTMLElement | null = null

function syncDraft() {
  draft.necessary = true
  draft.preferences = categories.value.preferences
  draft.analytics = categories.value.analytics
  draft.marketing = categories.value.marketing
  doNotSellOrShareDraft.value = doNotSellOrShare.value
}

function saveDraft() {
  savePreferences({
    preferences: draft.preferences,
    analytics: draft.analytics,
    marketing: draft.marketing,
    doNotSellOrShare: doNotSellOrShareDraft.value,
  })
}

watch(doNotSellOrShareDraft, (value) => {
  if (value) draft.marketing = false
})

watch(isPreferenceCenterOpen, (open) => {
  if (!import.meta.client) return
  document.body.style.overflow = open ? 'hidden' : ''

  if (open) {
    syncDraft()
    previouslyFocused = document.activeElement as HTMLElement | null
    nextTick(() => panelRef.value?.querySelector<HTMLElement>('button, input')?.focus())
  }
  else if (previouslyFocused) {
    previouslyFocused.focus()
    previouslyFocused = null
  }
}, { immediate: true })

useEventListener('keydown', (event: KeyboardEvent) => {
  if (!isPreferenceCenterOpen.value) return
  if (event.key === 'Escape') {
    closePreferenceCenter()
    return
  }

  if (event.key !== 'Tab' || !panelRef.value) return
  const focusable = Array.from(
    panelRef.value.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  )
  if (!focusable.length) return

  const first = focusable[0]!
  const last = focusable[focusable.length - 1]!
  const active = document.activeElement
  if (event.shiftKey && active === first) {
    event.preventDefault()
    last.focus()
  }
  else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
})

onUnmounted(() => {
  if (import.meta.client) document.body.style.overflow = ''
})
</script>
