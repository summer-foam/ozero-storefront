<template>
  <ShopifyLoginPanel
    ref="loginPanel"
    :busy="shopifyLogin.submitting.value"
    :failed="shopifyLogin.failed.value"
    :captcha-provider="loginCaptchaProvider"
    :turnstile-site-key="turnstileInvisibleSiteKey"
    @continue="shopifyLogin.continueWithEmail"
  />
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'auth',
})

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
  title: 'Create account',
  description: 'Create your OZERO account.',
  robots: 'noindex,nofollow',
})
</script>
