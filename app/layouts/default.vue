<template>
  <div class="min-h-screen bg-white text-neutral-950">
    <AnnouncementBar />
    <AppHeader />
    <main>
      <slot />
    </main>
    <AppFooter />
    <NewsletterPopup
      :model-value="isOpen"
      image-url="https://images.unsplash.com/photo-1480358074177-c2f76f7e00d3?w=1200&q=80&fit=crop&auto=format"
      @update:model-value="(v: boolean) => { if (!v) close() }"
    />
  </div>
</template>

<script setup lang="ts">
const { isOpen, close } = useNewsletterPopup()
</script>
