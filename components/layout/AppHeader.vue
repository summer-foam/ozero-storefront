<template>
  <header class="sticky top-0 z-50 border-b border-neutral-200 bg-white">
    <div class="container flex h-14 items-center justify-between">
      <NuxtLink class="text-sm font-bold uppercase tracking-[0.18em]" to="/">OZERO</NuxtLink>

      <nav class="hidden items-center gap-8 text-xs uppercase tracking-[0.06em] text-neutral-500 md:flex">
        <NuxtLink class="transition-colors hover:text-neutral-900" to="/collections/women">Women</NuxtLink>
        <NuxtLink class="transition-colors hover:text-neutral-900" to="/collections/men">Men</NuxtLink>
        <NuxtLink class="transition-colors hover:text-neutral-900" to="/collections/sport">Sport</NuxtLink>
        <NuxtLink class="transition-colors hover:text-neutral-900" to="/collections/work">Work</NuxtLink>
        <NuxtLink class="transition-colors hover:text-neutral-900" to="/collections/sale">Sale</NuxtLink>
        <NuxtLink class="transition-colors hover:text-neutral-900" to="/blog">Blog</NuxtLink>
      </nav>

      <div class="flex items-center gap-1">
        <div class="hidden gap-1 md:flex">
          <UButton icon="i-lucide-search" variant="ghost" size="sm" aria-label="Search" />
          <UButton icon="i-lucide-user" variant="ghost" size="sm" aria-label="Account" />
          <UButton icon="i-lucide-shopping-bag" variant="ghost" size="sm" aria-label="Cart" />
        </div>
        <UButton class="md:hidden" icon="i-lucide-menu" variant="ghost" size="sm" aria-label="Open menu" />
      </div>
    </div>
  </header>
</template>
