<template>
  <div class="mt-4" data-managed-challenge>
    <p v-if="state === 'loading'" role="status" aria-live="polite" class="text-sm text-neutral-600">
      {{ $t('common.challenge.loading') }}
    </p>
    <p v-else-if="state === 'ready'" role="status" aria-live="polite" class="text-sm text-neutral-600">
      {{ $t('common.challenge.ready') }}
    </p>
    <p v-else-if="state === 'verified'" role="status" aria-live="polite" class="text-sm text-green-700">
      {{ $t('common.challenge.verified') }}
    </p>
    <div v-else role="alert" aria-live="assertive" class="text-sm text-red-700">
      <p>{{ $t(state === 'expired' ? 'common.challenge.expired' : 'common.challenge.unavailable') }}</p>
      <button
        type="button"
        data-challenge-retry
        class="mt-2 min-h-11 border border-neutral-300 px-4 font-medium text-neutral-950 hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2"
        @click="retry"
      >
        {{ $t('common.actions.retry') }}
      </button>
    </div>

    <TurnstileChallenge
      :key="mountKey"
      :site-key="siteKey"
      :action="action"
      mode="managed"
      :reset-key="resetKey"
      @ready="handleReady"
      @verified="handleVerified"
      @expired="handleExpired"
      @error="handleError"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import TurnstileChallenge from './TurnstileChallenge.client.vue'

type ManagedChallengeState = 'loading' | 'ready' | 'verified' | 'expired' | 'error'

const props = defineProps<{
  siteKey: string
  action: 'contact' | 'guest_order_lookup'
  resetKey?: number
}>()
const emit = defineEmits<{ verified: [token: string] }>()
const state = ref<ManagedChallengeState>('loading')
const mountKey = ref(0)
const challengeReady = ref(false)

function handleReady() {
  challengeReady.value = true
  state.value = 'ready'
}

function handleVerified(token: string) {
  state.value = 'verified'
  emit('verified', token)
}

function handleExpired() {
  state.value = 'expired'
  emit('verified', '')
}

function handleError() {
  state.value = 'error'
  emit('verified', '')
}

function retry() {
  challengeReady.value = false
  state.value = 'loading'
  emit('verified', '')
  mountKey.value++
}

watch(() => props.resetKey, (value, previous) => {
  if (value !== previous) state.value = challengeReady.value ? 'ready' : 'loading'
})
</script>
