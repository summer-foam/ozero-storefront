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

const items = [
  { to: '/account', label: 'Dashboard', icon: 'i-lucide-layout-dashboard' },
  { to: '/account/orders', label: 'Orders', icon: 'i-lucide-package' },
  { to: '/account/settings', label: 'Settings', icon: 'i-lucide-user-cog' },
  { to: '/account/address-book', label: 'Address Book', icon: 'i-lucide-map-pin' },
  { to: '/account/favorites', label: 'Saved Items', icon: 'i-lucide-heart' },
]

function isActive(path: string) {
  if (path === '/account') return route.path === path
  return route.path === path || route.path.startsWith(`${path}/`)
}
</script>
