<template>
  <div v-if="pending" role="status" class="py-12 text-sm text-neutral-600">{{ $t('account.extras.loading') }}</div>
  <div v-else-if="error" role="alert" class="space-y-3 border border-red-200 p-5">
    <p class="text-sm text-red-800">{{ error }}</p>
    <UButton color="neutral" variant="outline" :disabled="busy" @click="$emit('retry')">{{ $t('account.extras.retry') }}</UButton>
  </div>
  <div v-else-if="!signedIn" class="space-y-4 border border-neutral-200 p-8 text-center">
    <p>{{ $t('account.portal.signIn') }}</p>
    <UButton color="neutral" :to="loginUrl">{{ $t('account.auth.signIn') }}</UButton>
  </div>
  <slot v-else />
</template>

<script setup lang="ts">
defineProps<{ pending: boolean; error: string; signedIn: boolean; loginUrl: string; busy?: boolean }>()
defineEmits<{ retry: [] }>()
</script>
