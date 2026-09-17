<template>
  <main class="bg-white text-neutral-950">
    <section class="border-b border-neutral-200 bg-neutral-100">
      <div class="container grid gap-10 py-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:py-20">
        <div class="max-w-2xl">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{{ $t('content.pages.contact') }}</p>
          <h1 class="mt-5 text-4xl font-semibold leading-none tracking-tight sm:text-5xl lg:text-6xl">
            {{ $t('copy.howCanWeHelp_yydla1') }}
          </h1>
          <p class="mt-6 max-w-xl text-base leading-8 text-neutral-600">
            {{ $t('copy.whetherYouAreTrackingAnOrderChoosingThe_2835vh') }}
          </p>
          <div class="mt-8 grid gap-3 sm:grid-cols-2">
            <NuxtLinkLocale
              v-for="shortcut in supportShortcuts"
              :key="shortcut.title"
              :to="shortcut.to"
              class="group border border-neutral-300 bg-white p-5 text-left transition hover:border-neutral-950 active:scale-[0.98]"
            >
              <UIcon :name="shortcut.icon" class="size-5 text-brand" />
              <h2 class="mt-4 text-sm font-semibold">{{ shortcut.title }}</h2>
              <p class="mt-2 text-sm leading-6 text-neutral-600">{{ shortcut.body }}</p>
              <span class="mt-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-950">
                {{ shortcut.label }}
                <UIcon name="i-lucide-arrow-right" class="size-4 transition group-hover:translate-x-0.5" />
              </span>
            </NuxtLinkLocale>
          </div>
        </div>

        <div class="relative min-h-[360px] overflow-hidden">
          <NuxtImg
            src="/generated/contact-support-winter-care.png"
            :alt="$t('copy.customerPreparingWinterGlovesNearALaptopAnd_1vw7hhm')"
            class="absolute inset-0 h-full w-full object-cover"
            sizes="sm:100vw lg:55vw"
          />
        </div>
      </div>
    </section>

    <section class="container grid gap-10 py-16 lg:grid-cols-[1fr_0.75fr] lg:py-24">
      <ContactForm
        :form="form" :errors="errors" :images="images" :busy="busy" :submitting="submitting"
        :processing="processing" :progress="progress" :total-bytes="totalBytes" :image-error="imageError"
        :uncompressed="uncompressed" :sent="sent" :submit-error="submitError" :captcha-reset="captchaReset"
        :captcha-required="contactCaptchaProvider !== 'none'" :captcha-verified="Boolean(captchaToken)"
        @update="updateField" @submit="submitContact" @add-images="addFiles" @remove-image="removeImage"
        @captcha-token="captchaToken = $event"
      >
        <template #captcha="{ resetKey }">
          <ManagedTurnstileChallenge
            v-if="contactCaptchaProvider === 'turnstile'"
            :site-key="turnstileManagedSiteKey"
            action="contact"
            :reset-key="resetKey"
            @verified="setContactChallengeToken"
          />
        </template>
      </ContactForm>

      <aside class="flex flex-col gap-6">
        <section class="border border-neutral-200 p-6">
          <UIcon name="i-lucide-clock-3" class="size-5 text-brand" />
          <h2 class="mt-4 text-lg font-semibold">{{ $t('copy.customerCareHours_124xarx') }}</h2>
          <p class="mt-3 text-sm leading-7 text-neutral-600">
            {{ $t('copy.mondayFriday900Am600Pm_uggexp') }}
          </p>
        </section>

        <section class="border border-neutral-200 p-6">
          <UIcon name="i-lucide-map-pin" class="size-5 text-brand" />
          <h2 class="mt-4 text-lg font-semibold">{{ $t('copy.serviceArea_3hbdtp') }}</h2>
          <p class="mt-3 text-sm leading-7 text-neutral-600">
            {{ $t('copy.ozeroIsAnOnlineStorefrontServingOverseasCustomers_5tstvv') }}
          </p>
        </section>

        <section class="border border-neutral-200 p-6">
          <UIcon name="i-lucide-shield-check" class="size-5 text-brand" />
          <h2 class="mt-4 text-lg font-semibold">{{ $t('copy.whatToInclude_40d3tk') }}</h2>
          <ul class="mt-3 space-y-2 text-sm leading-7 text-neutral-600">
            <li v-for="item in messageTips" :key="item" class="flex gap-2">
              <span class="mt-3 size-1.5 shrink-0 bg-brand" />
              <span>{{ item }}</span>
            </li>
          </ul>
        </section>
      </aside>
    </section>
  </main>
</template>

<script setup lang="ts">
import ContactForm from '~~/components/contact/ContactForm.vue'
import ManagedTurnstileChallenge from '~~/components/security/ManagedTurnstileChallenge.client.vue'
import type { ContactFormInput } from '~~/types/contact'
import { useContactForm } from '~~/composables/useContactForm'
import { CONTACT_CATEGORY_OPTIONS } from '~~/utils/contact'

const { locale, t } = useI18n()
const publicConfig = useRuntimeConfig().public as Record<string, unknown> & {
  contactCaptchaProvider?: string
  turnstileManagedSiteKey?: string
}
const contactCaptchaProvider = String(publicConfig.contactCaptchaProvider ?? 'none').trim()
const turnstileManagedSiteKey = String(publicConfig.turnstileManagedSiteKey ?? '')
const { form, errors, busy, submitting, sent, submitError, captchaToken, captchaReset, uploads, submitContact } = useContactForm(
  () => locale.value,
  undefined,
  () => contactCaptchaProvider,
)
const { images, processing, progress, error: imageError, uncompressed, totalBytes, addFiles, removeImage } = uploads
function setContactChallengeToken(token: string) {
  captchaToken.value = token
  if (token && submitError.value === 'captchaRequired') submitError.value = ''
}
function updateField(field: keyof ContactFormInput, value: string) {
  // Only visible fields are emitted by ContactForm; locale and CAPTCHA have their own sources.
  if (field === 'category') form.category = CONTACT_CATEGORY_OPTIONS.find(option => option.value === value)?.value || ''
  else if (field !== 'locale' && field !== 'captchaToken') form[field] = value
}
const supportShortcuts = computed(() => [
  { icon: 'i-lucide-package-search', title: t('content.contact.categories.order-support'), body: t('content.contact.orderShortcut'), label: t('content.contact.useForm'), to: '#contact-form' },
  { icon: 'i-lucide-message-circle-question', title: t('content.contact.categories.product-advice'), body: t('content.contact.productShortcut'), label: t('content.contact.askSpecialist'), to: '#contact-form' },
])
const messageTips = computed(() => [t('content.contact.tipOrder'), t('content.contact.tipProduct'), t('content.contact.tipImages')])
useSeoMeta({
  title: () => t('content.contact.seoTitle'),
  description: () => t('content.contact.seoDescription'),
  ogTitle: () => t('content.contact.seoTitle'),
  ogDescription: () => t('content.contact.seoDescription'),
  ogImage: '/generated/contact-support-winter-care.png',
})
</script>
