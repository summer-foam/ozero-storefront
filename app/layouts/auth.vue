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
const route = useRoute()
const { t } = useI18n()

const presentationPath = computed(() => route.path.length > 1 ? route.path.replace(/\/+$/, '') : route.path)
const presentation = computed(() => ({
  eyebrow: 'OZERO account',
  title: t('commerce.wishlist.welcomeTitle'),
  description: t('commerce.wishlist.welcomeDescription'),
}))
</script>
