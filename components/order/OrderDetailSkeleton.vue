<template>
  <div class="space-y-5" role="status" :aria-label="$t('copy.loadingOrderDetails_1af3wp1')">
    <section class="border border-neutral-200 bg-white p-5 sm:p-6">
      <SkeletonBlock class="h-4 w-32" />
      <SkeletonBlock class="mt-3 h-8 w-64" />
      <div class="mt-5 flex flex-wrap gap-3">
        <SkeletonBlock class="h-9 w-36" />
        <SkeletonBlock class="h-9 w-36" />
      </div>
    </section>

    <div class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <section class="border border-neutral-200 bg-white p-5 sm:p-6">
        <SkeletonBlock class="h-5 w-40" />
        <div class="mt-5 divide-y divide-neutral-200 border-y border-neutral-200">
          <div v-for="index in 2" :key="index" class="grid grid-cols-[88px_minmax(0,1fr)] gap-4 py-5 sm:grid-cols-[104px_minmax(0,1fr)_8rem]">
            <SkeletonBlock class="aspect-square w-full" />
            <div class="space-y-3">
              <SkeletonBlock class="h-5 w-3/4" />
              <SkeletonBlock class="h-4 w-1/2" />
              <SkeletonBlock class="h-4 w-20" />
            </div>
            <SkeletonBlock class="hidden h-5 w-24 justify-self-end sm:block" />
          </div>
        </div>
      </section>

      <aside class="space-y-5">
        <section class="border border-neutral-200 bg-neutral-50 p-5 sm:p-6">
          <SkeletonBlock class="h-4 w-36" />
          <div class="mt-5 space-y-3">
            <SkeletonBlock v-for="index in 4" :key="index" class="h-4 w-full" />
          </div>
        </section>
        <section class="border border-neutral-200 bg-white p-5 sm:p-6">
          <SkeletonBlock class="h-4 w-40" />
          <SkeletonBlock class="mt-4 h-20 w-full" />
        </section>
      </aside>
    </div>
  </div>
</template>
