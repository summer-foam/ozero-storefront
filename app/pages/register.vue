<template>
  <RegisterForm v-if="shopifyLogin.useMock" :redirect-to="redirectTo" />
  <ShopifyLoginPanel v-else :busy="shopifyLogin.submitting.value" :failed="shopifyLogin.failed.value" @continue="shopifyLogin.continueWithEmail" />
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'auth',
})

const route = useRoute()
const shopifyLogin = useShopifyLogin()

const redirectTo = computed(() => {
  const redirect = route.query.redirect
  return typeof redirect === 'string' && redirect.startsWith('/') ? redirect : '/account'
})

useSeoMeta({
  title: 'Create account',
  description: 'Create your OZERO account.',
  robots: 'noindex,nofollow',
})
</script>
