<template>
  <div class="flex min-h-screen flex-col bg-white text-neutral-950">
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-neutral-900 focus:shadow-lg focus:outline focus:outline-2 focus:outline-neutral-900"
    >{{ $t('common.actions.skipToContent') }}</a>
    <AnnouncementBar :items="announcements" />
    <AppHeader :links="headerLinks" />
    <main id="main-content" tabindex="-1" class="flex-1 outline-none">
      <slot />
    </main>
    <AppFooter :groups="footerGroups" @subscribed="markSubscribed" />
    <SearchModal />
    <CartDrawer />
    <NewsletterPopup
      :model-value="isOpen"
      image-url="https://images.unsplash.com/photo-1480358074177-c2f76f7e00d3?w=1200&q=80&fit=crop&auto=format"
      @update:model-value="(v: boolean) => { if (!v) close() }"
    />
  </div>
</template>

<script setup lang="ts">
const { isOpen, close, markSubscribed } = useNewsletterPopup()
const { announcements, headerLinks, footerGroups } = await useSiteChrome()
</script>
