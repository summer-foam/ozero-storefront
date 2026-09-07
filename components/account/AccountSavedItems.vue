<template>
  <div class="space-y-5">
    <p class="text-sm text-neutral-600">
      {{ result.totalCount }} {{ $t('copy.savedItem_d5ujk3') }}{{ result.totalCount === 1 ? '' : 's' }}
    </p>

    <div v-if="result.items.length" class="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
      <div
        v-for="item in result.items"
        :key="item.id || item.targetId"
        class="space-y-3"
      >
        <ProductCard :product="item.product" />
        <UButton
          block
          variant="outline"
          color="neutral"
          size="sm"
          icon="i-lucide-heart-off"
          @click="$emit('remove', item.targetId, item.type)"
        >
          {{ $t('copy.remove_9c35st') }}
        </UButton>
      </div>
    </div>

    <EmptyState
      v-else
      icon="i-lucide-heart"
      :title="$t('copy.noSavedItemsYet_ad8ts7')"
      description="Items you save will appear here so you can find them later."
      class="border border-neutral-200"
    >
      <template #action>
        <UButton color="neutral" :to="localePath('/')">{{ $t('copy.browseProducts_mpfep9') }}</UButton>
      </template>
    </EmptyState>
  </div>
</template>

<script setup lang="ts">
import type { PaginatedResult, SavedItem } from '~~/types/account'
const localePath = useLocalePath()

defineProps<{
  result: PaginatedResult<SavedItem>
}>()

defineEmits<{
  remove: [targetId: string, type: number]
}>()
</script>
