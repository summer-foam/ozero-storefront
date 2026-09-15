<template>
  <nav :aria-label="$t('copy.accountNavigation_c8cmp2')" class="overflow-x-auto">
    <div class="flex min-w-max gap-2">
      <NuxtLinkLocale
        v-for="item in items"
        :key="item.to"
        :to="item.to"
        class="inline-flex h-10 items-center gap-2 border px-3 text-sm font-medium transition-colors"
        :class="isActive(item.to)
          ? 'border-neutral-950 bg-neutral-950 text-white'
          : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400 hover:text-neutral-950'"
      >
        <UIcon :name="item.icon" class="size-4 shrink-0" />
        <span>{{ item.label }}</span>
      </NuxtLinkLocale>
    </div>
  </nav>
</template>

<script setup lang="ts">
const route = useRoute()

const { t } = useI18n()
const items = computed(() => [
  { to: '/account/orders', label: t('account.portal.orders'), icon: 'i-lucide-package' },
  { to: '/account/settings', label: t('account.portal.profile'), icon: 'i-lucide-user-cog' },
  { to: '/account/address-book', label: t('account.portal.addresses'), icon: 'i-lucide-map-pin' },
  { to: '/account/requests', label: t('account.portal.requests'), icon: 'i-lucide-rotate-ccw' },
  { to: '/account/favorites', label: t('account.portal.favorites'), icon: 'i-lucide-heart' },
  { to: '/account/history', label: t('account.history.title'), icon: 'i-lucide-history' },
  { to: '/account/reviews', label: t('account.reviews.title'), icon: 'i-lucide-message-square' },
  { to: '/account/restock', label: t('commerce.restock.accountNav'), icon: 'i-lucide-bell-ring' },
])
function isActive(path: string) {
  const current = route.path.replace(/^\/ja(?=\/|$)/, '')
  return current === path || current.startsWith(`${path}/`)
}
</script>
