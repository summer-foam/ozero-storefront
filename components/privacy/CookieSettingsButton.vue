<template>
  <div class="flex flex-col items-center gap-1">
    <button
      type="button"
      class="rounded-sm text-xs text-white underline decoration-neutral-500 underline-offset-4 transition-colors hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-wait disabled:opacity-60"
      :disabled="pending"
      :aria-busy="pending"
      @click="showPreferences"
    >
      {{ $t('common.footer.cookieSettings') }}
    </button>
    <p v-if="error" role="alert" class="text-xs text-red-200">
      {{ $t('common.footer.cookieSettingsError') }}
    </p>
  </div>
</template>

<script setup lang="ts">
const { pending, error, showPreferences } = useTrackingConsent()
</script>
