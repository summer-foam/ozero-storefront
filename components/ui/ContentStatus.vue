<template>
  <div role="status" class="py-8 text-sm leading-7" :class="dark ? 'text-neutral-300' : 'text-neutral-600'">
    <p>{{ $t(pending ? 'content.status.loading' : error ? 'content.status.error' : 'content.status.updating') }}</p>
    <button v-if="error" type="button" class="mt-3 underline underline-offset-4" :disabled="pending" @click="$emit('retry')">
      {{ $t('content.status.retry') }}
    </button>
  </div>
</template>

<script setup lang="ts">
defineProps<{ error?: boolean; pending?: boolean; dark?: boolean }>()
defineEmits<{ retry: [] }>()
</script>
