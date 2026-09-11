<template>
  <AuthShell
    :page-key="presentationPath"
    :eyebrow="presentation.eyebrow"
    :title="presentation.title"
    :description="presentation.description"
  >
    <slot />
  </AuthShell>
</template>

<script setup lang="ts">
interface AuthPresentation {
  eyebrow: string
  title: string
  description: string
}

const route = useRoute()
const useMock = useRuntimeConfig().public.useMock
const { t } = useI18n()

const presentations: Record<string, AuthPresentation> = {
  '/login': {
    eyebrow: 'OZERO account',
    title: 'Built for warm returns.',
    description: 'Sign in to keep checkout details, order history and account support close at hand.',
  },
  '/register': {
    eyebrow: 'OZERO account',
    title: 'Start with a warmer checkout.',
    description: 'Create an account for faster checkout, saved profile details and order visibility.',
  },
  '/forgot-password': {
    eyebrow: 'OZERO account',
    title: 'Recover your account securely.',
    description: 'Use your account email to start password recovery and return to your OZERO checkout.',
  },
}

const presentationPath = computed(() => route.path.length > 1 ? route.path.replace(/\/+$/, '') : route.path)
const presentation = computed(() => useMock ? (presentations[presentationPath.value] ?? presentations['/login']!) : {
  eyebrow: 'OZERO account',
  title: t('commerce.wishlist.welcomeTitle'),
  description: t('commerce.wishlist.welcomeDescription'),
})
</script>
