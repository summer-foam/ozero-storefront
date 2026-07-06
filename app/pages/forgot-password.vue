<template>
  <AuthShell
    eyebrow="OZERO account"
    title="Recover your account securely."
    description="Use your account email to start password recovery and return to your OZERO checkout."
  >
    <ForgotPasswordForm />
  </AuthShell>
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'auth',
})

useSeoMeta({
  title: 'Forgot password | OZERO',
  description: 'Reset your OZERO account password.',
  robots: 'noindex,nofollow',
})
</script>
