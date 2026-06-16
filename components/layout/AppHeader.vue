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
    <div class="container flex h-14 items-center justify-between">
      <NuxtLink to="/" aria-label="OZERO home" class="relative block h-8">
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
        class="hidden items-center gap-8 text-xs uppercase tracking-[0.06em] md:flex [&_a]:transition-colors [&_a]:duration-[450ms] [&_a]:ease-premium"
        :class="isTransparent
          ? 'text-white/80 [&_a:hover]:text-white'
          : 'text-neutral-700 [&_a:hover]:text-neutral-950'"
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
            class="transition-colors duration-[450ms] ease-premium"
            :class="isTransparent ? '!text-white hover:!bg-white/10' : '!text-neutral-700 hover:!text-neutral-950'"
          />
          <UButton
            icon="i-lucide-user"
            variant="ghost"
            size="sm"
            aria-label="Account"
            class="transition-colors duration-[450ms] ease-premium"
            :class="isTransparent ? '!text-white hover:!bg-white/10' : '!text-neutral-700 hover:!text-neutral-950'"
          />
          <UButton
            icon="i-lucide-shopping-bag"
            variant="ghost"
            size="sm"
            aria-label="Cart"
            class="transition-colors duration-[450ms] ease-premium"
            :class="isTransparent ? '!text-white hover:!bg-white/10' : '!text-neutral-700 hover:!text-neutral-950'"
          />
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
</script>
