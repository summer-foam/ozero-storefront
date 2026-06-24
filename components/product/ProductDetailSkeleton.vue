<template>
  <!-- Mirrors the top area of app/pages/product/[slug].vue:
       container breadcrumb, then the two-column gallery + purchase panel grid. -->
  <div>
    <!-- Breadcrumb row (real: container py-6 with <Breadcrumb />) -->
    <div class="container py-6">
      <SkeletonBlock class="h-4 w-48 rounded" />
    </div>

    <section class="container pb-12">
      <!-- Mobile-only header (real: mb-4 md:hidden — title + price line) -->
      <div class="mb-4 md:hidden">
        <SkeletonBlock class="h-7 w-3/4 rounded" />
        <SkeletonBlock class="mt-2 h-5 w-1/3 rounded" />
      </div>

      <!-- Two-column grid (real: grid-cols-1 gap-8 md:grid-cols-[1.5fr_1fr] md:gap-12) -->
      <div class="grid grid-cols-1 gap-8 md:grid-cols-[1.5fr_1fr] md:gap-12">
        <!-- Gallery (left) — large image placeholder -->
        <SkeletonBlock class="aspect-square w-full md:aspect-[4/5]" />

        <!-- Purchase panel (right) — title, price, options, button -->
        <div class="flex flex-col gap-4">
          <!-- Title (hidden on mobile in the real panel, but harmless as a block here) -->
          <SkeletonBlock class="hidden h-8 w-4/5 rounded md:block" />
          <!-- Price line -->
          <SkeletonBlock class="hidden h-6 w-1/3 rounded md:block" />

          <!-- Option groups (e.g. size / color selectors) -->
          <div class="mt-2 flex flex-col gap-3">
            <SkeletonBlock class="h-4 w-24 rounded" />
            <div class="flex gap-2">
              <SkeletonBlock class="h-10 w-16 rounded" />
              <SkeletonBlock class="h-10 w-16 rounded" />
              <SkeletonBlock class="h-10 w-16 rounded" />
            </div>
          </div>
          <div class="flex flex-col gap-3">
            <SkeletonBlock class="h-4 w-24 rounded" />
            <div class="flex gap-2">
              <SkeletonBlock class="h-10 w-10 rounded-full" />
              <SkeletonBlock class="h-10 w-10 rounded-full" />
              <SkeletonBlock class="h-10 w-10 rounded-full" />
            </div>
          </div>

          <!-- Add-to-bag button (real: h-12 full-width) -->
          <SkeletonBlock class="mt-2 h-12 w-full rounded" />
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
// No props — pure layout placeholder for the PDP top area.
</script>
