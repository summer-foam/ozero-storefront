<template>
  <div class="mx-auto max-w-[1800px]" aria-busy="true">
    <div class="px-4 py-6 min-[901px]:px-12"><SkeletonBlock class="h-4 w-48" /></div>
    <div class="px-4 pb-5 min-[901px]:hidden"><SkeletonBlock class="h-7 w-3/4" /><SkeletonBlock class="mt-2 h-4 w-1/3" /></div>
    <div class="grid min-[901px]:grid-cols-[2fr_1fr]">
      <div class="grid gap-1 min-[901px]:grid-cols-2">
        <SkeletonBlock class="aspect-[4/5] w-full" />
        <SkeletonBlock class="hidden aspect-[4/5] w-full min-[901px]:block" />
      </div>
      <div class="space-y-6 px-4 py-6 min-[901px]:px-12 min-[901px]:py-0">
        <SkeletonBlock class="hidden h-7 w-4/5 min-[901px]:block" />
        <SkeletonBlock class="h-4 w-1/3" />
        <div class="flex gap-3"><SkeletonBlock v-for="i in 3" :key="i" class="size-9 rounded-full" /></div>
        <SkeletonBlock class="h-4 w-1/4" />
        <div class="flex gap-2"><SkeletonBlock v-for="i in 5" :key="i" class="size-11" /></div>
        <SkeletonBlock class="h-11 w-full" />
        <SkeletonBlock class="mt-8 h-4 w-3/4" />
        <SkeletonBlock class="h-4 w-full" />
      </div>
    </div>
  </div>
</template>
