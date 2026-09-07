<template>
  <section class="container py-8 sm:py-10">
    <div class="flex flex-col gap-6">
      <div class="flex flex-col gap-5 border-b border-neutral-200 pb-6">
        <div>
          <p class="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">{{ $t('account.nav.account') }}</p>
          <h1 class="mt-2 text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">
            {{ title }}
          </h1>
          <p v-if="description" class="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">
            {{ description }}
          </p>
        </div>

        <AccountNav />
      </div>

      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  description?: string
}>()
</script>
