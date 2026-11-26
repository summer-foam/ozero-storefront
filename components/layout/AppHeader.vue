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
        class="hidden max-w-full items-center gap-5 overflow-hidden text-xs uppercase tracking-[0.06em] md:flex lg:gap-8 [&_a]:whitespace-nowrap [&_a]:transition-colors [&_a]:duration-[450ms] [&_a]:ease-premium"
        :class="isTransparent
          ? 'text-white/80 [&_a:hover]:text-white'
          : 'text-neutral-700 [&_a:hover]:text-neutral-950'"
      >
        <component
          :is="link.external ? 'a' : resolveLink"
          v-for="link in desktopNavLinks"
          :key="link.id"
          v-bind="navigationLinkProps(link)"
          :class="link.accent && !isTransparent ? 'text-brand hover:text-brand/80' : ''"
        >{{ link.label }}</component>
      </nav>

      <div class="flex items-center gap-1 md:justify-self-end">
        <div class="hidden gap-1 md:flex">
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
              :aria-haspopup="action.key === 'search' ? 'dialog' : undefined"
              class="transition-colors duration-[450ms] ease-premium"
              :class="isTransparent ? '!text-white hover:!bg-white/10' : '!text-neutral-700 hover:!text-neutral-950'"
              @click="action.onSelect?.()"
            />
          </template>
          <MarketSwitcher
            compact
            :transparent="isTransparent"
            @open="openMarketDialog"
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
              :aria-haspopup="action.key === 'search' ? 'dialog' : undefined"
              class="transition-colors duration-[450ms] ease-premium"
              :class="isTransparent ? '!text-white hover:!bg-white/10' : '!text-neutral-700 hover:!text-neutral-950'"
              @click="action.onSelect?.()"
            />
          </template>
          <UButton
            ref="mobileMenuButton"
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
      @after:leave="openPendingMarketDialog"
    >
      <template #title>
        <NuxtLink :to="localePath('/')" :aria-label="t('common.header.home')" class="block h-8" @click="closeMenu">
          <NuxtImg src="/logo/logo.svg" alt="OZERO" height="32" class="h-8 w-auto" />
        </NuxtLink>
      </template>

      <template #body>
        <!-- Layer 1 — primary navigation (always visible) -->
        <nav :aria-label="t('common.header.mainNavigation')" class="flex flex-col">
          <template v-for="link in navLinks" :key="link.id">
            <component
              :is="link.external ? 'a' : resolveLink"
              v-bind="navigationLinkProps(link)"
              class="py-3 text-base uppercase tracking-[0.08em] transition-colors duration-[450ms] ease-premium"
              :class="link.accent
                ? 'text-brand hover:text-brand/80'
                : 'text-neutral-900 hover:text-neutral-500'"
              @click="closeMenu"
            >
              {{ link.label }}
            </component>
            <div v-if="link.children.length" class="mb-2 flex flex-col border-l border-neutral-200 pl-4">
              <component
                :is="child.external ? 'a' : resolveLink"
                v-for="child in link.children"
                :key="child.id"
                v-bind="navigationLinkProps(child)"
                class="py-2 text-sm text-neutral-600 transition-colors duration-[450ms] ease-premium hover:text-neutral-900"
                @click="closeMenu"
              >
                {{ child.label }}
              </component>
            </div>
          </template>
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
            <MarketSwitcher @open="openMarketFromMenu" />
          </div>
        </template>
      </template>
    </USlideover>
    <MarketSelectionModal v-model:open="isMarketOpen" :return-focus="marketReturnFocus" />
  </header>
</template>

<script setup lang="ts">
import { resolveComponent } from 'vue'
import type { SiteMenuLink } from '~~/types/navigation'

const props = defineProps<{
  links: SiteMenuLink[]
}>()

const MAX_DESKTOP_NAV_LINKS = 6
const { t } = useI18n()
const localePath = useLocalePath()
const resolveLink = resolveComponent('NuxtLink')
const navLinks = computed(() => props.links ?? [])
const desktopNavLinks = computed(() => navLinks.value.slice(0, MAX_DESKTOP_NAV_LINKS))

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

const desktopActions = actions

const mobileActions = computed(() => actions.value.filter((action) => action.key !== 'account'))

const { y } = useWindowScroll()
const route = useRoute()
const isHeroPage = computed(() => route.meta.heroHeader === true)
const isTransparent = computed(() => isHeroPage.value && y.value < 56)

const isMenuOpen = ref(false)
const isMarketOpen = ref(false)
const marketPending = ref(false)
const mobileMenuButton = ref<{ $el: HTMLElement } | null>(null)
const marketReturnFocus = shallowRef<HTMLElement | null>(null)

function openMarketDialog(event: MouseEvent) {
  marketReturnFocus.value = event.currentTarget as HTMLElement
  isMarketOpen.value = true
}

function openMarketFromMenu() {
  marketReturnFocus.value = mobileMenuButton.value?.$el ?? null
  marketPending.value = true
  closeMenu()
}

function openPendingMarketDialog() {
  if (!marketPending.value) return
  marketPending.value = false
  isMarketOpen.value = true
}

function openMenu() {
  isMenuOpen.value = true
}

function closeMenu() {
  isMenuOpen.value = false
}

watch(() => route.fullPath, closeMenu)
</script>
