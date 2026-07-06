<template>
  <AuthShell
    eyebrow="OZERO account"
    title="Built for warm returns."
    description="Sign in to keep checkout details, order history and account support close at hand."
  >
    <LoginForm :redirect-to="redirectTo" />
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
  title: 'Sign in',
  description: 'Sign in to your OZERO account.',
  robots: 'noindex,nofollow',
})
</script>
