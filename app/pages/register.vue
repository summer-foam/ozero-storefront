<template>
  <ShopifyLoginPanel :busy="shopifyLogin.submitting.value" :failed="shopifyLogin.failed.value" @continue="shopifyLogin.continueWithEmail" />
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'auth',
})

const shopifyLogin = useShopifyLogin()

useSeoMeta({
  title: 'Create account',
  description: 'Create your OZERO account.',
  robots: 'noindex,nofollow',
})
</script>
