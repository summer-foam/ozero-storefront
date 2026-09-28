<script setup lang="ts">
import type { SizeGuideCategory } from '~~/types/size-guide'

defineProps<{ initialCategory?: SizeGuideCategory }>()
const open = ref(false)
const route = useRoute()
const { groups, loading, error, load, refresh } = useSizeGuide()
watch(open, (value) => { if (value) void load() })
watch(() => route.fullPath, () => { open.value = false })
</script>

<template>
  <UModal
    v-model:open="open"
    :title="$t('commerce.sizing.title')"
    :description="$t('commerce.sizing.modalIntro')"
    :close="false"
    :ui="{
      content: 'w-full max-w-none h-dvh max-h-dvh rounded-none sm:h-auto sm:max-h-[calc(100dvh-4rem)] sm:max-w-[750px] bg-white text-neutral-950',
      header: 'px-6 pt-7 pb-5 sm:px-8',
      title: 'text-xl font-semibold tracking-tight',
      description: 'mt-2 pr-6 text-sm leading-6 text-neutral-500',
      body: 'p-6 pt-0 sm:p-8 sm:pt-0',
      footer: 'flex-col items-stretch gap-3 bg-neutral-50 px-6 py-5 sm:px-8',
      overlay: 'bg-black/40',
    }"
  >
    <template #close="{ ui }">
      <UButton icon="i-lucide-x" color="neutral" variant="ghost" :class="ui.close({ class: 'cursor-pointer' })" :aria-label="$t('commerce.sizing.close')" />
    </template>
    <button type="button" class="inline-flex min-h-10 items-center gap-1.5 text-xs text-neutral-600 underline underline-offset-4 transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-4">
      <UIcon name="i-lucide-ruler" class="size-3.5" aria-hidden="true" />
      {{ $t('commerce.sizing.chart') }}
    </button>
    <template #body>
      <SizeGuide compact :groups="groups" :loading="loading" :error="error" :initial-category="initialCategory" @retry="refresh" />
    </template>
    <template #footer>
      <NuxtLinkLocale to="/size-guide" class="flex min-h-10 items-center justify-between gap-4 text-sm font-semibold transition-colors hover:text-brand" @click="open = false">
        {{ $t('commerce.sizing.fullGuide') }}
        <UIcon name="i-lucide-arrow-up-right" class="size-4" aria-hidden="true" />
      </NuxtLinkLocale>
      <p class="text-xs leading-6 text-neutral-500">
        {{ $t('commerce.sizing.needHelp') }}
        <NuxtLinkLocale to="/contact" class="ml-1 text-neutral-900 underline underline-offset-4" @click="open = false">{{ $t('commerce.sizing.contact') }}</NuxtLinkLocale>
      </p>
    </template>
  </UModal>
</template>
