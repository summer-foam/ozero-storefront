<template>
  <header
    class="sticky top-0 z-50 border-b transition-colors duration-300"
    :class="[
      isTransparent ? 'bg-transparent border-transparent' : 'bg-white border-neutral-200',
      isHeroPage ? '-mb-14' : '',
    ]"
  >
    <div class="container flex h-14 items-center justify-between">
      <NuxtLink to="/">
        <NuxtImg
          v-show="!isTransparent"
          src="/logo/logo.svg"
          alt="OZERO"
          height="32"
          class="h-8 w-auto transition-opacity duration-300"
        />
        <NuxtImg
          v-show="isTransparent"
          src="/logo/logo-w.svg"
          alt="OZERO"
          height="32"
          class="h-8 w-auto transition-opacity duration-300"
        />
      </NuxtLink>

      <nav
        class="hidden items-center gap-8 text-xs uppercase tracking-[0.06em] transition-colors duration-300 md:flex [&_a]:transition-colors"
        :class="isTransparent
          ? 'text-white/70 [&_a:hover]:text-white'
          : 'text-neutral-500 [&_a:hover]:text-neutral-900'"
      >
        <NuxtLink to="/collections/women">Women</NuxtLink>
        <NuxtLink to="/collections/men">Men</NuxtLink>
        <NuxtLink to="/collections/beanie-scarf">Beanie &amp; Scarf</NuxtLink>
        <NuxtLink to="/collections/sport">Sport</NuxtLink>
        <NuxtLink to="/collections/work">Work</NuxtLink>
        <NuxtLink to="/collections/sale">Sale</NuxtLink>
        <NuxtLink to="/blog">Blog</NuxtLink>
      </nav>

      <div class="flex items-center gap-1">
        <div class="hidden gap-1 md:flex">
          <UButton
            icon="i-lucide-search"
            variant="ghost"
            size="sm"
            aria-label="Search"
            class="transition-colors duration-300"
            :class="isTransparent ? '!text-white hover:!bg-white/10' : ''"
          />
          <UButton
            icon="i-lucide-user"
            variant="ghost"
            size="sm"
            aria-label="Account"
            class="transition-colors duration-300"
            :class="isTransparent ? '!text-white hover:!bg-white/10' : ''"
          />
          <UChip :show="cartStore.count > 0" :text="cartStore.count" :ui="{ base: 'bg-[#FFA300]' }" size="lg">
            <UButton
              icon="i-lucide-shopping-bag"
              variant="ghost"
              size="sm"
              aria-label="Cart"
              class="transition-colors duration-300"
              :class="isTransparent ? '!text-white hover:!bg-white/10' : ''"
              @click="cartStore.open()"
            />
          </UChip>
        </div>
        <UButton class="md:hidden" icon="i-lucide-menu" variant="ghost" size="sm" aria-label="Open menu" />
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
const { y } = useWindowScroll()
const route = useRoute()
const isHeroPage = computed(() => route.meta.heroHeader === true)
const isTransparent = computed(() => isHeroPage.value && y.value < 56)
const cartStore = useCartStore()
</script>
