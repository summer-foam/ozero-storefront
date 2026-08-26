<template>
  <RegisterForm :redirect-to="redirectTo" />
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
