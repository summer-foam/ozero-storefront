<template>
  <!-- Mirrors ProductCard.vue: aspect-[3/4] image block, then mt-3 with two text lines. -->
  <div class="block">
    <!-- Image (real: aspect-[3/4] overflow-hidden bg-neutral-100) -->
    <SkeletonBlock class="aspect-[3/4] w-full" />
    <div class="mt-3">
      <!-- Title line (real: text-sm font-semibold) -->
      <SkeletonBlock class="h-4 w-3/4 rounded" />
      <!-- Price line (real: mt-1 text-sm text-neutral-500) -->
      <SkeletonBlock class="mt-1 h-4 w-1/3 rounded" />
    </div>
  </div>
</template>

<script setup lang="ts">
// No props — pure layout placeholder for a single ProductCard.
</script>
