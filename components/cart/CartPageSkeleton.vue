<template>
  <section class="py-8 md:py-10" aria-busy="true">
    <div class="container">
      <div role="status" aria-live="polite" class="sr-only">{{ $t('copy.loadingCart_6rniqn') }}</div>

      <div class="mb-5 flex max-w-[800px] flex-wrap items-center justify-between gap-4">
        <SkeletonBlock class="h-9 w-48 rounded" />
        <SkeletonBlock class="h-8 w-28 rounded" />
      </div>

      <SkeletonBlock class="h-9 w-44 rounded" />

      <div class="mt-4 grid gap-10 lg:grid-cols-[minmax(0,800px)_446px] lg:items-start lg:justify-between">
        <div>
          <section class="bg-white">
            <div class="flex flex-wrap items-center gap-3 border-b border-neutral-200 px-3 py-4">
              <SkeletonBlock class="size-5 rounded" />
              <SkeletonBlock class="h-4 w-20 rounded" />
              <span class="h-5 w-px bg-neutral-200" aria-hidden="true" />
              <SkeletonBlock class="h-4 w-40 rounded" />
            </div>

            <div class="border-b border-neutral-200">
              <article
                v-for="item in 2"
                :key="item"
                class="grid grid-cols-[112px_minmax(0,1fr)] gap-5 border-b border-neutral-200 bg-white px-2 py-6 sm:grid-cols-[126px_minmax(0,1fr)]"
              >
                <SkeletonBlock class="h-36 w-full sm:h-[148px]" />

                <div class="min-w-0 pr-8">
                  <SkeletonBlock class="h-5 w-3/4 rounded" />
                  <div class="mt-3 space-y-2">
                    <SkeletonBlock class="h-4 w-32 rounded" />
                    <SkeletonBlock class="h-4 w-24 rounded" />
                  </div>

                  <div class="mt-4 flex items-end justify-between gap-4">
                    <SkeletonBlock class="h-6 w-24 rounded" />
                    <SkeletonBlock class="h-5 w-20 rounded" />
                  </div>

                  <div class="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <SkeletonBlock class="h-4 w-28 rounded" />
                    <SkeletonBlock class="h-4 w-44 rounded" />
                  </div>
                </div>
              </article>
            </div>
          </section>

          <section class="mt-8 border-t border-neutral-400 pt-7">
            <SkeletonBlock class="h-8 w-36 rounded" />
            <div class="mt-3 border border-neutral-200 bg-white px-4 py-4">
              <SkeletonBlock class="h-5 w-4/5 rounded" />
            </div>
          </section>
        </div>

        <div class="space-y-5 lg:sticky lg:top-24">
          <SkeletonBlock class="h-24 w-full rounded" />
          <SkeletonBlock class="h-28 w-full rounded" />

          <aside class="space-y-5">
            <SkeletonBlock class="h-8 w-32 rounded" />
            <div class="space-y-4 bg-white">
              <SkeletonBlock class="h-5 w-full rounded" />
              <SkeletonBlock class="h-5 w-full rounded" />
              <SkeletonBlock class="h-5 w-4/5 rounded" />
              <SkeletonBlock class="h-12 w-full rounded" />
              <SkeletonBlock class="h-12 w-full rounded" />
            </div>
          </aside>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
// Pure layout placeholder for the /cart first-load state.
</script>
