<template>
  <NuxtLayout>
    <ErrorState
      v-if="isNotFound"
      :code="404"
      :title="$t('copy.pageNotFound_z4jwvr')"
      description="The page you’re looking for doesn’t exist or has moved."
    >
      <template #actions>
        <UButton :to="localePath('/')" color="primary">{{ $t('copy.backToHome_1tj3b6q') }}</UButton>
        <UButton :to="localePath('/search')" color="neutral" variant="outline">{{ $t('copy.browseProducts_mpfep9') }}</UButton>
      </template>
    </ErrorState>

    <ErrorState
      v-else
      :code="error.statusCode || 500"
      :title="$t('copy.somethingWentWrong_x0ig66')"
      description="An unexpected error occurred. Please try again."
    >
      <template #actions>
        <UButton color="primary" @click="handleError">{{ $t('common.actions.retry') }}</UButton>
        <UButton :to="localePath('/')" color="neutral" variant="outline">{{ $t('copy.backToHome_1tj3b6q') }}</UButton>
      </template>
    </ErrorState>
  </NuxtLayout>
</template>

<script setup lang="ts">
import type { NuxtError } from '#app'
const localePath = useLocalePath()

const props = defineProps<{ error: NuxtError }>()

const isNotFound = computed(() => Number(props.error?.statusCode) === 404)

function handleError() {
  clearError({ redirect: '/' })
}
</script>
