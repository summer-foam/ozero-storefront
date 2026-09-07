<template>
  <div class="border-b border-neutral-200">
    <div class="container flex flex-wrap justify-center gap-x-8 gap-y-2 py-3 text-xs uppercase tracking-[0.1em] text-neutral-500">
      <span class="inline-flex items-center gap-1.5">
        <UIcon name="i-lucide-truck" class="size-3.5" />
        {{ $t('content.trust.freeShipping') }}
      </span>
      <span class="inline-flex items-center gap-1.5">
        <UIcon name="i-lucide-rotate-ccw" class="size-3.5" />
        {{ $t('content.trust.freeReturns') }}
      </span>
      <span class="inline-flex items-center gap-1.5">
        <UIcon name="i-lucide-star" class="size-3.5" />
        {{ $t('content.trust.reviews') }}
      </span>
    </div>
  </div>
</template>
