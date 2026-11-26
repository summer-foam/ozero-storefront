<template>
  <footer class="site-footer">
    <div class="footer-container">
      <NuxtLink :to="localePath('/')" :aria-label="$t('common.header.home')" class="footer-logo">
        <NuxtImg src="/logo/logo-w.svg" alt="OZERO" height="36" class="h-9 w-auto" />
      </NuxtLink>
      <div class="footer-main">
        <section :aria-labelledby="`${footerId}-newsletter-title`" class="footer-newsletter">
          <h2 :id="`${footerId}-newsletter-title`" class="text-xl font-normal tracking-tight">{{ $t('common.footer.newsletter.title') }}</h2>
          <p class="mt-3 text-sm leading-6 text-[#c3c3c3]">{{ $t('common.footer.newsletter.description') }}</p>
          <div v-if="submitted" role="status" class="mt-8 border-y border-white/25 py-6 text-sm leading-6">
            <p class="font-medium">{{ $t('common.footer.newsletter.success') }}</p>
            <p class="mt-2 text-[#c3c3c3]">{{ $t('common.footer.tagline') }}</p>
          </div>
          <form v-else class="mt-8" novalidate :aria-busy="submitting" @submit.prevent="onSubscribe">
            <label :for="`${footerId}-email`" class="block text-xs text-[#c3c3c3]">
              {{ $t('common.footer.newsletter.email') }} <span aria-hidden="true">*</span>
              <input
                :id="`${footerId}-email`"
                v-model="email"
                type="email"
                name="email"
                autocomplete="email"
                required
                :disabled="submitting"
                :aria-invalid="emailError ? 'true' : undefined"
                :aria-describedby="emailError ? `${footerId}-email-error` : undefined"
                class="footer-email text-sm"
                @blur="touched = true"
                @input="submitError = false"
              >
            </label>
            <p v-if="emailError" :id="`${footerId}-email-error`" role="alert" class="mt-2 text-xs text-red-200">{{ emailError }}</p>
            <TurnstileChallenge
              v-if="newsletterCaptchaProvider === 'turnstile'"
              ref="challengeRef"
              :site-key="turnstileInvisibleSiteKey"
              action="newsletter"
              mode="invisible"
            />
            <button type="submit" :disabled="!isEmailValid || submitting" class="footer-submit">
              {{ $t(submitting ? 'common.footer.newsletter.submitting' : 'common.footer.newsletter.submit') }}
            </button>
            <p v-if="submitError" role="alert" class="mt-3 text-xs leading-5 text-red-200">{{ $t('common.footer.newsletter.error') }}</p>
            <p class="mt-3 text-[11px] leading-[1.6] text-[#b8b8b8]">
              {{ $t('common.footer.newsletter.consent') }}
              <NuxtLink :to="localePath('/policies/privacy')" class="underline underline-offset-2">{{ $t('common.footer.privacy') }}</NuxtLink>
            </p>
          </form>
        </section>
        <nav class="footer-navigation" :aria-label="$t('common.footer.navigation')">
          <section v-for="(group, index) in groups" :key="group.id" class="footer-group" :class="{ 'is-expanded': expanded[group.id] }">
            <h2 class="text-sm font-normal">
              <span class="footer-desktop-heading">{{ group.title }}</span>
              <button type="button" class="footer-toggle" :aria-expanded="!!expanded[group.id]" :aria-controls="`${footerId}-group-${index}`" @click="expanded[group.id] = !expanded[group.id]">
                {{ group.title }}
                <UIcon name="i-lucide-chevron-down" class="footer-chevron size-4" aria-hidden="true" />
              </button>
            </h2>
            <ul :id="`${footerId}-group-${index}`" class="footer-links">
              <li v-for="item in group.links" :key="item.id">
                <component :is="item.external ? 'a' : resolveLink" v-bind="navigationLinkProps(item)">{{ item.label }}</component>
              </li>
            </ul>
          </section>
        </nav>
      </div>
      <nav v-if="resolvedSocialLinks.length" class="footer-social" :aria-label="$t('common.footer.socialNavigation')">
        <ul class="footer-social-list">
          <li v-for="channel in resolvedSocialLinks" :key="channel.id">
            <a
              :href="channel.href"
              :aria-label="channel.label"
              :title="channel.label"
              target="_blank"
              rel="noopener noreferrer"
              class="footer-social-link"
            >
              <UIcon :name="channel.icon" class="size-[18px]" aria-hidden="true" />
            </a>
          </li>
        </ul>
      </nav>
      <div class="footer-bottom">
        <p>{{ $t('common.footer.copyright', { year: new Date().getFullYear() }) }}</p>
        <div class="flex flex-wrap items-start gap-x-6 gap-y-4">
          <NuxtLink :to="localePath('/policies/privacy')">{{ $t('common.footer.privacy') }}</NuxtLink>
          <NuxtLink :to="localePath('/policies/terms')">{{ $t('common.footer.terms') }}</NuxtLink>
          <CookieSettingsButton />
        </div>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { resolveComponent } from 'vue'
import { useNewsletterSubscription } from '~~/composables/useNewsletterSubscription'
import TurnstileChallenge from '~~/components/security/TurnstileChallenge.client.vue'
import { FOOTER_SOCIAL_LINKS } from '~~/config/social-links'
import type { FooterMenuGroup, SiteMenuLink } from '~~/types/navigation'
import type { FooterSocialLink } from '~~/types/social'

interface InvisibleChallengeHandle {
  execute: () => Promise<string>
  reset: () => void
}

const props = defineProps<{
  groups: FooterMenuGroup[]
  socialLinks?: FooterSocialLink[]
}>()
const resolvedSocialLinks = computed<FooterSocialLink[]>(() =>
  props.socialLinks?.length ? props.socialLinks : [...FOOTER_SOCIAL_LINKS],
)
const emit = defineEmits<{ subscribed: [] }>()
const { t } = useI18n()
const localePath = useLocalePath()
const resolveLink = resolveComponent('NuxtLink')
const footerId = useId()
const expanded = ref<Record<string, boolean>>({})
const email = ref('')
const touched = ref(false)
const submitted = ref(false)
const submitError = ref(false)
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
const isEmailValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()))
const emailError = computed(() => {
  if (!touched.value || !email.value.trim() || isEmailValid.value) return ''
  return t('common.footer.newsletter.invalidEmail')
})

async function onSubscribe() {
  if (submitting.value || submitted.value) return
  touched.value = true
  if (!isEmailValid.value) return
  submitError.value = false
  try {
    if (!await subscribe(email.value.trim())) return
    submitted.value = true
    emit('subscribed')
  }
  catch {
    submitError.value = true
  }
}

function navigationLinkProps(link: SiteMenuLink) {
  return link.external
    ? { href: link.to, target: '_blank', rel: 'noopener noreferrer' }
    : { to: localePath(link.to) }
}
</script>

<style scoped>
.site-footer { background: #252525; color: #f5f5f5; }
.footer-container { max-width: 1264px; margin-inline: auto; padding: 64px 32px 32px; }
.footer-logo { display: inline-block; }
.footer-main { display: grid; grid-template-columns: minmax(0, 350px) minmax(0, 1fr); gap: clamp(48px, 7vw, 104px); margin-top: 32px; }
.footer-newsletter { min-width: 0; }
.footer-navigation { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 32px; padding-top: 4px; }
.footer-links { display: flex; flex-direction: column; gap: 12px; margin-top: 20px; color: #c3c3c3; font-size: 14px; line-height: 1.6; }
.footer-links a { overflow-wrap: anywhere; }
.footer-toggle { display: none; }
.footer-email { display: block; width: 100%; min-height: 44px; padding: 8px 0; border-bottom: 1px solid #818181; border-radius: 0; background: transparent; color: #fff; font-family: inherit; }
.footer-email:focus { outline: none; box-shadow: none; border-bottom-color: #fff; }
.footer-email[aria-invalid="true"] { border-color: #ffc9c9; }
.footer-submit { width: 100%; min-height: 48px; margin-top: 24px; padding: 12px 16px; border: 1px solid #aaa; font-size: 14px; transition: background-color 150ms, color 150ms; }
.footer-submit:enabled:hover { background: #f5f5f5; color: #252525; }
.footer-submit:disabled { border-color: #606060; color: #a3a3a3; cursor: default; }
.footer-social { margin-top: 56px; }
.footer-social-list { display: flex; align-items: center; gap: 4px; }
.footer-social-link { display: grid; width: 44px; height: 44px; place-items: center; color: #c3c3c3; transition: color 150ms, transform 150ms; }
.footer-social-link:hover { color: #fff; text-decoration: none; transform: translateY(-1px); }
.footer-bottom { display: flex; justify-content: space-between; gap: 24px; margin-top: 24px; padding-top: 24px; border-top: 1px solid #494949; color: #c3c3c3; font-size: 12px; line-height: 1.6; }
.site-footer :is(a, button):focus-visible { outline: 2px solid #fff; outline-offset: 4px; }
.site-footer a:hover { color: #fff; text-decoration: underline; text-underline-offset: 4px; }

@media (max-width: 900px) {
  .footer-container { padding: 48px 24px 32px; }
  .footer-main { grid-template-columns: 1fr; gap: 48px; }
  .footer-newsletter { max-width: 480px; }
  .footer-navigation { grid-template-columns: 1fr; gap: 0; padding-top: 0; }
  .footer-group { border-bottom: 1px solid #494949; }
  .footer-desktop-heading { display: none; }
  .footer-toggle { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; min-height: 60px; text-align: left; }
  .footer-chevron { transition: transform 180ms; }
  .is-expanded .footer-chevron { transform: rotate(180deg); }
  .footer-links { display: none; margin-top: 0; padding-bottom: 20px; gap: 4px; }
  .footer-links a { display: flex; align-items: center; min-height: 44px; }
  .is-expanded .footer-links { display: flex; }
  .footer-social { margin-top: 40px; }
  .footer-bottom { flex-direction: column; margin-top: 16px; }
}
@media (max-width: 480px) {
  .footer-container { padding-inline: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .footer-chevron, .footer-submit, .footer-social-link { transition: none; }
  .footer-social-link:hover { transform: none; }
}
</style>
