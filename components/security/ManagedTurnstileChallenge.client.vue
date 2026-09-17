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
      :key="challenge.id"
      :site-key="siteKey"
      :action="action"
      mode="managed"
      :reset-key="resetKey"
      @ready="challenge.ready"
      @verified="challenge.verified"
      @expired="challenge.expired"
      @error="challenge.error"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue'
import TurnstileChallenge from './TurnstileChallenge.client.vue'

type ManagedChallengeState = 'loading' | 'ready' | 'verified' | 'expired' | 'error'

const props = defineProps<{
  siteKey: string
  action: 'contact' | 'guest_order_lookup'
  resetKey?: number
}>()
const emit = defineEmits<{ verified: [token: string] }>()
const state = ref<ManagedChallengeState>('loading')
const challengeReady = ref(false)
let nextGeneration = 0

function isCurrentGeneration(generation: number) {
  return challenge.value.id === generation
}

function handleReady(generation: number) {
  if (!isCurrentGeneration(generation)) return
  challengeReady.value = true
  state.value = 'ready'
}

function handleVerified(generation: number, token: string) {
  if (!isCurrentGeneration(generation)) return
  state.value = 'verified'
  emit('verified', token)
}

function handleExpired(generation: number) {
  if (!isCurrentGeneration(generation)) return
  state.value = 'expired'
  emit('verified', '')
}

function handleError(generation: number) {
  if (!isCurrentGeneration(generation)) return
  state.value = 'error'
  emit('verified', '')
}

function createChallengeGeneration() {
  const id = ++nextGeneration
  return {
    id,
    ready: () => handleReady(id),
    verified: (token: string) => handleVerified(id, token),
    expired: () => handleExpired(id),
    error: () => handleError(id),
  }
}

const challenge = shallowRef(createChallengeGeneration())

function remountChallenge() {
  challengeReady.value = false
  state.value = 'loading'
  emit('verified', '')
  challenge.value = createChallengeGeneration()
}

function retry() {
  remountChallenge()
}

watch(() => props.resetKey, (value, previous) => {
  if (value !== previous) remountChallenge()
}, { flush: 'sync' })
</script>
