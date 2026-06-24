<template>
  <NuxtLayout>
    <ErrorState
      v-if="isNotFound"
      :code="404"
      title="Page not found"
      description="The page you’re looking for doesn’t exist or has moved."
    >
      <template #actions>
        <UButton to="/" color="primary">Back to home</UButton>
        <UButton to="/search/" color="neutral" variant="outline">Browse products</UButton>
      </template>
    </ErrorState>

    <ErrorState
      v-else
      :code="error.statusCode || 500"
      title="Something went wrong"
      description="An unexpected error occurred. Please try again."
    >
      <template #actions>
        <UButton color="primary" @click="handleError">Try again</UButton>
        <UButton to="/" color="neutral" variant="outline">Back to home</UButton>
      </template>
    </ErrorState>
  </NuxtLayout>
</template>

<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()

const isNotFound = computed(() => Number(props.error?.statusCode) === 404)

function handleError() {
  clearError({ redirect: '/' })
}
</script>
