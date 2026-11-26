<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-300"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition-opacity duration-300"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="modelValue"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="newsletter-title"
      >
        <!-- Dialog panel -->
        <div ref="panelRef" class="relative flex w-full max-w-[1000px] flex-col overflow-hidden bg-white md:h-[680px] md:flex-row">

          <!-- Left: media panel -->
          <div class="relative h-60 shrink-0 md:h-auto md:flex-[0_0_55%]">
            <video
              v-if="videoUrl"
              :src="videoUrl"
              autoplay
              muted
              loop
              playsinline
              class="absolute inset-0 h-full w-full object-cover"
            />
            <NuxtImg
              v-else-if="resolvedImageUrl"
              :src="resolvedImageUrl"
              alt=""
              aria-hidden="true"
              class="absolute inset-0 h-full w-full object-cover"
            />
            <div
              v-else
              class="absolute inset-0 bg-gradient-to-br from-neutral-200 to-neutral-300"
            />
          </div>

          <!-- Right: form panel -->
          <div class="relative flex flex-1 flex-col justify-center overflow-y-auto px-10 py-12">

            <!-- Close button -->
            <button
              type="button"
              class="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 transition-colors hover:bg-neutral-200"
              :aria-label="$t('copy.closeNewsletterPopup_cpiefg')"
              @click="handleClose"
            >
              <UIcon name="i-lucide-x" class="h-4 w-4 text-neutral-500" />
            </button>

            <!-- Success state -->
            <div v-if="submitted" class="py-8 text-center">
              <p class="text-sm leading-relaxed text-neutral-600">
                {{ $t('copy.thanksForSigningUpUseCode_f3rkvj') }}
                <span class="font-semibold text-neutral-900">{{ activeOffer.code }}</span>
                {{ $t('copy.for_1bzk7tc') }} {{ activeOffer.label }} {{ $t('copy.yourFirstOrder_1j2esyu') }}
              </p>
              <div class="mt-6 border border-neutral-200 px-5 py-4">
                <p class="text-[10px] uppercase tracking-[0.14em] text-neutral-400">{{ $t('copy.yourCode_1g0a97n') }}</p>
                <p class="mt-2 text-2xl font-semibold tracking-[0.12em] text-neutral-900">{{ activeOffer.code }}</p>
              </div>
              <button
                type="button"
                data-test="newsletter-copy-code"
                class="mt-5 w-full rounded-full bg-neutral-900 py-4 text-xs uppercase tracking-[0.12em] text-white transition-colors hover:bg-neutral-700"
                @click="copyCode"
              >
                {{ $t('copy.copyCode_pyv7t') }}
              </button>
              <p v-if="activeOffer.terms" class="mt-4 text-[10px] leading-relaxed text-neutral-400">{{ activeOffer.terms }}</p>
            </div>

            <!-- Default state -->
            <template v-else>
              <p class="text-xs uppercase tracking-[0.12em] text-neutral-400">{{ promotion?.eyebrow || $t('copy.newHere_18kf0bq') }}</p>
              <p class="mt-1 text-sm text-neutral-500">{{ promotion?.subtitle || $t('copy.stretchThePossibilities_1pfzzai') }}</p>
              <h2
                id="newsletter-title"
                class="mt-3 text-4xl font-light tracking-tight text-neutral-900"
              >
                {{ promotion?.heading || $t('copy.get15Off_kgiwxf') }}
              </h2>

              <form class="mt-8" @submit.prevent="onSubmit">
                <!-- Email input — underline style -->
                <div class="border-b border-neutral-300 pb-1 transition-colors focus-within:border-neutral-900">
                  <input
                    ref="emailInput"
                    v-model="email"
                    type="email"
                    :placeholder="$t('copy.emailAddress_1cdit03')"
                    :aria-label="$t('copy.emailAddress_1cdit03')"
                    autocomplete="email"
                    maxlength="254"
                    class="w-full bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-400"
                  >
                </div>
                <p v-if="emailError" class="mt-1 text-xs text-red-500">{{ emailError }}</p>
                <p v-if="submitError" role="alert" aria-live="assertive" class="mt-1 text-xs text-red-500">{{ submitError }}</p>

                <p class="mt-4 text-xs leading-relaxed text-neutral-400">
                  {{ $t('copy.newsletterMarketingConsent') }}
                  {{ $t('copy.bySigningUpYouAgreeToOur_64ybh6') }}
                  <NuxtLinkLocale to="/policies/terms" class="underline transition-colors hover:text-neutral-600" @click="handleClose">{{ $t('copy.termsOfUse_1wr163q') }}</NuxtLinkLocale>
                  {{ $t('copy.and_47gkh2') }}
                  <NuxtLinkLocale to="/policies/privacy" class="underline transition-colors hover:text-neutral-600" @click="handleClose">{{ $t('content.pages.privacyPolicy') }}</NuxtLinkLocale>{{ $t('copy.unsubscribeAtAnyTime_1g52qiq') }}
                </p>

                <TurnstileChallenge
                  v-if="newsletterCaptchaProvider === 'turnstile'"
                  ref="challengeRef"
                  :site-key="turnstileInvisibleSiteKey"
                  action="newsletter"
                  mode="invisible"
                />

                <button
                  type="submit"
                  :disabled="submitting"
                  class="mt-5 w-full rounded-full bg-neutral-900 py-4 text-xs uppercase tracking-[0.12em] text-white transition-colors hover:bg-neutral-700 disabled:opacity-50"
                >
                  {{ $t('copy.emailMe15Off_kbtiu3') }}
                </button>
              </form>

              <p v-if="activeOffer.terms" class="mt-5 text-[10px] leading-relaxed text-neutral-400">
                *{{ activeOffer.terms }}
              </p>
            </template>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { newsletterOffer } from '~~/config/newsletter-offer'
import { useAnalytics } from '~~/composables/useAnalytics'
import { useNewsletterSubscription } from '~~/composables/useNewsletterSubscription'
import TurnstileChallenge from '~~/components/security/TurnstileChallenge.client.vue'
import type { NewsletterAnalyticsPayload, NewsletterPopupTrigger, NewsletterPromotionConfig } from '~~/types/newsletter'

interface InvisibleChallengeHandle {
  execute: () => Promise<string>
  reset: () => void
}

const props = defineProps<{
  modelValue: boolean
  imageUrl?: string
  videoUrl?: string
  trigger?: NewsletterPopupTrigger | null
  promotion?: NewsletterPromotionConfig | null
}>()

const activeOffer = computed(() => props.promotion?.offer ?? newsletterOffer)
const resolvedImageUrl = computed(() => props.imageUrl || props.promotion?.imageUrl)

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'subscribed' | 'coupon-copy'): void
}>()

const email = ref('')
const emailError = ref('')
const submitError = ref('')
const submitted = ref(false)
const challengeRef = ref<InvisibleChallengeHandle | null>(null)
const publicConfig = useRuntimeConfig().public as Record<string, unknown> & {
  newsletterCaptchaProvider?: string
  turnstileInvisibleSiteKey?: string
}
const newsletterCaptchaProvider = String(publicConfig.newsletterCaptchaProvider ?? 'none').trim()
const turnstileInvisibleSiteKey = String(publicConfig.turnstileInvisibleSiteKey ?? '')
const { submitting, subscribe } = useNewsletterSubscription({
  captchaProvider: () => newsletterCaptchaProvider,
  executeChallenge: () => challengeRef.value?.execute() ?? Promise.reject(new Error('Newsletter challenge is unavailable')),
  resetChallenge: () => challengeRef.value?.reset(),
})
const { track } = useAnalytics()

const panelRef = ref<HTMLElement | null>(null)
const emailInput = ref<HTMLInputElement | null>(null)
// The element focused before the dialog opened, so focus can be restored on close.
let previouslyFocused: HTMLElement | null = null

function handleClose() {
  emit('update:modelValue', false)
}

function validateEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function analyticsPayload(): NewsletterAnalyticsPayload {
  return {
    trigger: props.trigger,
    offerCode: activeOffer.value.code,
    offerLabel: activeOffer.value.label,
  }
}

async function onSubmit() {
  if (submitting.value) return
  emailError.value = ''
  submitError.value = ''
  const trimmedEmail = email.value.trim()

  if (!trimmedEmail) {
    emailError.value = 'Please enter your email address.'
    return
  }
  if (!validateEmail(trimmedEmail)) {
    emailError.value = 'Please enter a valid email address.'
    return
  }

  track('newsletter_popup_submit', analyticsPayload())
  try {
    if (!await subscribe(trimmedEmail)) return
    submitted.value = true
    track('newsletter_popup_success', analyticsPayload())
    emit('subscribed')
  }
  catch {
    submitError.value = 'We could not sign you up right now. Please try again.'
    track('newsletter_popup_error', analyticsPayload())
  }
}

async function copyCode() {
  await navigator.clipboard.writeText(activeOffer.value.code)
  track('newsletter_coupon_copy', analyticsPayload())
  emit('coupon-copy')
}

// Body scroll lock + focus management
watch(() => props.modelValue, (open) => {
  if (!import.meta.client) return
  document.body.style.overflow = open ? 'hidden' : ''

  if (open) {
    // Remember what had focus so it can be restored when the dialog closes,
    // then move focus into the dialog (email is the primary action).
    previouslyFocused = document.activeElement as HTMLElement | null
    nextTick(() => emailInput.value?.focus())
  }
  else if (previouslyFocused) {
    previouslyFocused.focus()
    previouslyFocused = null
  }
}, { immediate: true })

// ESC to close + Tab focus trap — useEventListener is auto-imported via @vueuse/nuxt
useEventListener('keydown', (e: KeyboardEvent) => {
  if (!props.modelValue) return

  if (e.key === 'Escape') {
    handleClose()
    return
  }

  if (e.key !== 'Tab' || !panelRef.value) return

  // Keep Tab/Shift+Tab cycling within the dialog's focusable elements.
  const focusable = Array.from(
    panelRef.value.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  )
  if (!focusable.length) return

  const first = focusable[0]!
  const last = focusable[focusable.length - 1]!
  const active = document.activeElement

  if (e.shiftKey && active === first) {
    e.preventDefault()
    last.focus()
  }
  else if (!e.shiftKey && active === last) {
    e.preventDefault()
    first.focus()
  }
})

// Restore scroll on unmount in case popup is destroyed while open
onUnmounted(() => {
  if (import.meta.client) {
    document.body.style.overflow = ''
  }
})
</script>
