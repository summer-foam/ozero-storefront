<template>
  <div class="space-y-5">
  <UAlert v-if="route.query.changed === 'email'" color="success" :title="$t('account.portal.emailChanged')" />
  <ShopifyLoginPanel
    ref="loginPanel"
    :busy="shopifyLogin.submitting.value"
    :failed="shopifyLogin.failed.value"
    :captcha-provider="loginCaptchaProvider"
    :turnstile-site-key="turnstileInvisibleSiteKey"
    @continue="shopifyLogin.continueWithEmail"
  />
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'auth',
})

const route = useRoute()
const publicConfig = useRuntimeConfig().public as Record<string, unknown> & {
  loginCaptchaProvider?: string
  turnstileInvisibleSiteKey?: string
}
const loginCaptchaProvider = String(publicConfig.loginCaptchaProvider ?? 'none').trim()
const turnstileInvisibleSiteKey = String(publicConfig.turnstileInvisibleSiteKey ?? '')
const loginPanel = ref<{
  executeChallenge: () => Promise<string>
  resetChallenge: () => void
} | null>(null)
const shopifyLogin = useShopifyLogin({
  captchaProvider: () => loginCaptchaProvider,
  executeChallenge: () => loginPanel.value?.executeChallenge() ?? Promise.reject(new Error('Login challenge is unavailable')),
  resetChallenge: () => loginPanel.value?.resetChallenge(),
})

useSeoMeta({
  title: 'Sign in',
  description: 'Sign in to your OZERO account.',
  robots: 'noindex,nofollow',
})
</script>
