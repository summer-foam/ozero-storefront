<template>
  <AuthShell
    eyebrow="OZERO account"
    title="Start with a warmer checkout."
    description="Create an account for faster checkout, saved profile details and order visibility."
  >
    <RegisterForm :redirect-to="redirectTo" />
  </AuthShell>
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'auth',
})

const route = useRoute()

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
