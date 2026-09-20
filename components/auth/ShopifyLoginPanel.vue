<template>
  <form class="space-y-6" @submit.prevent="onSubmit">
    <h2 class="text-3xl font-semibold tracking-tight text-neutral-950">{{ $t('commerce.wishlist.signInTitle') }}</h2>
    <p class="text-sm leading-6 text-neutral-600">{{ $t('commerce.wishlist.signInDescription') }}</p>
    <p v-if="failed" role="alert" class="text-sm text-red-700">{{ $t('commerce.wishlist.signInError') }}</p>
    <label for="shopify-login-email" class="block text-sm font-medium text-neutral-950">
      {{ $t('account.auth.emailAddress') }}
      <input
        id="shopify-login-email"
        v-model="email"
        name="email"
        type="email"
        autocomplete="email"
        inputmode="email"
        :maxlength="254"
        required
        :readonly="busy"
        class="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-base text-neutral-950 outline-none transition-colors placeholder:text-neutral-400 focus:border-neutral-950"
        @keydown="emailCompletion.handleKeydown"
      >
    </label>
    <p v-if="emailCompletion.suggestion.value" class="-mt-3 text-xs text-neutral-500" aria-live="polite">{{ $t('copy.pressTabToComplete_h2yivr') }} {{ emailCompletion.suggestion.value }}</p>
    <UCheckbox
      v-model="rememberMe"
      :label="$t('account.auth.rememberMe')"
      :disabled="busy"
      color="neutral"
    />
    <TurnstileChallenge
      v-if="captchaProvider === 'turnstile'"
      ref="challengeRef"
      :site-key="turnstileSiteKey"
      action="login"
      mode="invisible"
    />
    <UButton type="submit" :loading="busy" :disabled="busy" block color="neutral" size="lg">{{ $t('commerce.wishlist.continue') }}</UButton>
    <NuxtLinkLocale to="/account/favorites" class="block text-center text-sm underline underline-offset-4">{{ $t('commerce.wishlist.continueGuest') }}</NuxtLinkLocale>
  </form>
</template>

<script setup lang="ts">
import TurnstileChallenge from '~~/components/security/TurnstileChallenge.client.vue'

interface InvisibleChallengeHandle {
  execute: () => Promise<string>
  reset: () => void
}

const props = withDefaults(defineProps<{
  busy?: boolean
  failed?: boolean
  captchaProvider?: string
  turnstileSiteKey?: string
}>(), {
  captchaProvider: 'none',
  turnstileSiteKey: '',
})
const emit = defineEmits<{ continue: [email: string, rememberMe: boolean] }>()
const email = ref('')
const rememberMe = ref(false)
const emailCompletion = useEmailDomainCompletion(email)
const challengeRef = ref<InvisibleChallengeHandle | null>(null)
function onSubmit() {
  if (!props.busy) emit('continue', email.value.trim(), rememberMe.value)
}
function executeChallenge() {
  return challengeRef.value?.execute() ?? Promise.reject(new Error('Login challenge is unavailable'))
}
function resetChallenge() {
  challengeRef.value?.reset()
}
defineExpose({ executeChallenge, resetChallenge })
</script>
