<template>
  <div class="space-y-5">
  <UAlert v-if="route.query.changed === 'email'" color="success" :title="$t('account.portal.emailChanged')" />
  <ShopifyLoginPanel :busy="shopifyLogin.submitting.value" :failed="shopifyLogin.failed.value" @continue="shopifyLogin.continueWithEmail" />
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'auth',
})

const route = useRoute()
const shopifyLogin = useShopifyLogin()

useSeoMeta({
  title: 'Sign in',
  description: 'Sign in to your OZERO account.',
  robots: 'noindex,nofollow',
})
</script>
