<template>
  <header
    class="sticky top-0 z-50 border-b transition-[background-color,backdrop-filter,border-color,box-shadow] duration-[450ms] ease-premium"
    :class="[
      isTransparent
        ? 'bg-transparent border-transparent backdrop-blur-none shadow-none'
        : 'bg-white/85 border-neutral-200/70 backdrop-blur-lg backdrop-saturate-150 shadow-[0_4px_24px_-12px_rgba(15,23,42,0.12)]',
      isHeroPage ? '-mb-14' : '',
    ]"
  >
    <div class="container flex h-14 items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr]">
      <NuxtLink :to="localePath('/')" :aria-label="t('common.header.home')" class="relative block h-8">
        <NuxtImg
          src="/logo/logo.svg"
          alt=""
          height="32"
          class="h-8 w-auto transition-opacity duration-[450ms] ease-premium"
          :class="isTransparent ? 'opacity-0' : 'opacity-100'"
        />
        <NuxtImg
          src="/logo/logo-w.svg"
          alt=""
          height="32"
          aria-hidden="true"
          class="absolute left-0 top-0 h-8 w-auto transition-opacity duration-[450ms] ease-premium"
          :class="isTransparent ? 'opacity-100' : 'opacity-0'"
        />
      </NuxtLink>

      <nav
        :aria-label="t('common.header.mainNavigation')"
        class="hidden items-center gap-8 text-xs uppercase tracking-[0.06em] md:flex [&_a]:transition-colors [&_a]:duration-[450ms] [&_a]:ease-premium"
        :class="isTransparent
          ? 'text-white/80 [&_a:hover]:text-white'
          : 'text-neutral-700 [&_a:hover]:text-neutral-950'"
      >
        <component
          :is="link.external ? 'a' : resolveLink"
          v-for="link in navLinks"
          :key="link.id"
          v-bind="navigationLinkProps(link)"
        >{{ link.label }}</component>
      </nav>

      <div class="flex items-center gap-1 md:justify-self-end">
        <div class="hidden gap-1 md:flex">
          <UInput
            :placeholder="t('common.actions.searchPlaceholder')"
            icon="i-lucide-search"
            variant="ghost"
            size="sm"
            :aria-label="t('common.actions.search')"
            aria-haspopup="dialog"
            readonly
            width="20px"
            class="cursor-pointer transition-colors duration-[450ms] ease-premium"
            :ui="searchInputUi"
            @focus="openDesktopSearch"
          />
          <template v-for="action in desktopActions" :key="action.key">
            <UChip
              v-if="action.key === 'cart'"
              :show="cartStore.count > 0"
              :text="cartStore.count"
              position="bottom-right"
              inset
              :ui="{ base: 'bg-red-600 size-3 min-w-3 p-0' }"
            >
              <UButton
                :icon="action.icon"
                :to="action.to"
                variant="ghost"
                size="sm"
                :aria-label="action.label"
                class="!p-1 transition-colors duration-[450ms] ease-premium"
                :class="isTransparent ? '!text-white hover:!bg-white/10' : '!text-neutral-700 hover:!text-neutral-950'"
                @click="action.onSelect?.()"
              />
            </UChip>
            <UButton
              v-else
              :icon="action.icon"
              :to="action.to"
              variant="ghost"
              size="sm"
              :aria-label="action.label"
              class="transition-colors duration-[450ms] ease-premium"
              :class="isTransparent ? '!text-white hover:!bg-white/10' : '!text-neutral-700 hover:!text-neutral-950'"
              @click="action.onSelect?.()"
            />
          </template>
          <MarketSwitcher
            compact
            class="ml-1"
            :class="isTransparent ? '!text-white/80 hover:!text-white' : '!text-neutral-700 hover:!text-neutral-950'"
          />
        </div>

        <!-- Mobile: Search + Cart stay in the top bar (always reachable); the
             rest of the actions live inside the full-screen menu. -->
        <div class="flex items-center gap-1 md:hidden">
          <template v-for="action in mobileActions" :key="action.key">
            <UChip
              v-if="action.key === 'cart'"
              :show="cartStore.count > 0"
              :text="cartStore.count"
              position="bottom-right"
              inset
              :ui="{ base: 'bg-red-600 size-3 min-w-3 p-0' }"
            >
              <UButton
                :icon="action.icon"
                :to="action.to"
                variant="ghost"
                size="sm"
                :aria-label="action.label"
                class="!p-1 transition-colors duration-[450ms] ease-premium"
                :class="isTransparent ? '!text-white hover:!bg-white/10' : '!text-neutral-700 hover:!text-neutral-950'"
                @click="action.onSelect?.()"
              />
            </UChip>
            <UButton
              v-else
              :icon="action.icon"
              :to="action.to"
              variant="ghost"
              size="sm"
              :aria-label="action.label"
              class="transition-colors duration-[450ms] ease-premium"
              :class="isTransparent ? '!text-white hover:!bg-white/10' : '!text-neutral-700 hover:!text-neutral-950'"
              @click="action.onSelect?.()"
            />
          </template>
          <UButton
            class="transition-colors duration-[450ms] ease-premium"
            :class="isTransparent ? '!text-white hover:!bg-white/10' : '!text-neutral-700 hover:!text-neutral-950'"
            icon="i-lucide-menu"
            variant="ghost"
            size="sm"
            :aria-label="t('common.actions.openMenu')"
            @click="openMenu"
          />
        </div>
      </div>
    </div>

    <!-- Full-screen mobile menu: USlideover configured as a full-width white
         overlay (keeps Nuxt UI's focus trap, ESC/scroll-lock, a11y) to mirror
         the lululemon mobile menu. -->
    <USlideover
      v-model:open="isMenuOpen"
      :title="t('common.header.menu')"
      :close="{ icon: 'i-lucide-x', class: 'top-3 end-3 !text-neutral-900 hover:!text-neutral-900' }"
      :ui="{
        // Override Nuxt UI's default 200ms ease-in-out slide with a graceful,
        // asymmetric curve: the panel eases OUT on open (quick start, long
        // settle — easeOutQuint, mirrors --ease-premium) and eases IN on close
        // (accelerates cleanly off-screen). Backdrop fade is timed to match.
        content: 'max-w-full w-screen bg-white ring-0 '
          + 'data-[state=open]:animate-[slide-in-from-right_460ms_cubic-bezier(0.22,1,0.36,1)] '
          + 'data-[state=closed]:animate-[slide-out-to-right_340ms_cubic-bezier(0.64,0,0.78,0)]',
        overlay: 'data-[state=open]:animate-[fade-in_460ms_cubic-bezier(0.22,1,0.36,1)] '
          + 'data-[state=closed]:animate-[fade-out_360ms_cubic-bezier(0.64,0,0.78,0)]',
        header: 'h-14 min-h-14 px-4 items-center sm:px-6',
        body: 'px-4 py-8 sm:px-6',
        title: 'flex',
      }"
    >
      <template #title>
        <NuxtLink :to="localePath('/')" :aria-label="t('common.header.home')" class="block h-8" @click="closeMenu">
          <NuxtImg src="/logo/logo.svg" alt="OZERO" height="32" class="h-8 w-auto" />
        </NuxtLink>
      </template>

      <template #body>
        <!-- Layer 1 — primary navigation (always visible) -->
        <nav :aria-label="t('common.header.mainNavigation')" class="flex flex-col">
          <component
            :is="link.external ? 'a' : resolveLink"
            v-for="link in navLinks"
            :key="link.id"
            v-bind="navigationLinkProps(link)"
            class="py-3 text-base uppercase tracking-[0.08em] transition-colors duration-[450ms] ease-premium"
            :class="link.accent
              ? 'text-brand hover:text-brand/80'
              : 'text-neutral-900 hover:text-neutral-500'"
            @click="closeMenu"
          >
            {{ link.label }}
          </component>
        </nav>

        <!-- Layers 2 & 3: account/help links plus the locale/currency footer. -->
        <template v-if="SHOW_UTILITY_SECTIONS">
          <!-- Layer 2 — secondary / utility links -->
          <nav :aria-label="t('common.header.utilityNavigation')" class="mt-10 flex flex-col">
            <NuxtLink
              v-for="item in utilityLinks"
              :key="item.to"
              :to="localePath(item.to)"
              class="py-2.5 text-sm text-neutral-600 transition-colors duration-[450ms] ease-premium hover:text-neutral-900"
              @click="closeMenu"
            >
              {{ item.label }}
            </NuxtLink>
          </nav>

          <div class="mt-10 flex items-center gap-2 text-sm text-neutral-700">
            <MarketSwitcher />
          </div>
        </template>
      </template>
    </USlideover>
  </header>
</template>

<script setup lang="ts">
import { resolveComponent } from 'vue'
import type { SiteMenuLink } from '~~/types/navigation'

const props = defineProps<{
  links: SiteMenuLink[]
}>()

const { t } = useI18n()
const localePath = useLocalePath()
const resolveLink = resolveComponent('NuxtLink')
const navLinks = computed(() => props.links)

function navigationLinkProps(link: SiteMenuLink) {
  return link.external
    ? { href: link.to, target: '_blank', rel: 'noopener noreferrer' }
    : { to: localePath(link.to) }
}

const SHOW_UTILITY_SECTIONS = true

const utilityLinks = computed(() => [
  { to: '/account', label: t('common.nav.account') },
  { to: '/account/orders', label: t('common.nav.orders') },
  { to: '/account/settings', label: t('common.nav.settings') },
  { to: '/account/address-book', label: t('common.nav.addressBook') },
  { to: '/account/favorites', label: t('common.nav.savedItems') },
  { to: '/help', label: t('common.nav.helpSupport') },
])

const ui = useUiStore()
const cartStore = useCartStore()

interface HeaderAction {
  key: string
  icon: string
  label: string
  to?: string
  onSelect?: () => void
}

const actions = computed<HeaderAction[]>(() => [
  { key: 'search', icon: 'i-lucide-search', label: t('common.actions.search'), onSelect: () => ui.openSearch() },
  { key: 'account', icon: 'i-lucide-user', label: t('common.nav.account'), to: localePath('/account') },
  { key: 'cart', icon: 'i-lucide-shopping-bag', label: t('common.actions.cart'), onSelect: () => cartStore.open() },
])

// Desktop already exposes the search input, so only Account + Cart remain as
// standalone actions. Mobile keeps Search + Cart because it has no input field.
const desktopActions = computed(() => actions.value.filter((action) => action.key !== 'search'))

const mobileActions = computed(() => actions.value.filter((action) => action.key !== 'account'))

const { y } = useWindowScroll()
const route = useRoute()
const isHeroPage = computed(() => route.meta.heroHeader === true)
const isTransparent = computed(() => isHeroPage.value && y.value < 56)

// Release focus before opening the dialog. Otherwise UModal can restore focus
// to this trigger on close, fire the focus handler again, and reopen itself.
function openDesktopSearch(event: FocusEvent) {
  const input = event.currentTarget as HTMLInputElement | null
  input?.blur()
  ui.openSearch()
}

const searchInputUi = computed(() => {
  if (isTransparent.value) {
    return {
      base: '!text-white placeholder:!text-white/70 hover:!bg-white/10',
      leadingIcon: '!text-white',
    }
  }
  return {
    base: '!text-neutral-800 placeholder:!text-neutral-400',
    leadingIcon: '!text-neutral-600',
  }
})

const isMenuOpen = ref(false)
function openMenu() {
  isMenuOpen.value = true
}

function closeMenu() {
  isMenuOpen.value = false
}

watch(() => route.fullPath, closeMenu)
</script>
