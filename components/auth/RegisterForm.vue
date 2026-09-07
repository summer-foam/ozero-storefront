<template>
  <form class="space-y-5" novalidate @submit.prevent="onSubmit">
    <div>
      <p class="text-sm font-medium uppercase tracking-[0.16em] text-neutral-500">{{ $t('account.auth.joinOzero') }}</p>
      <h2 class="mt-2 text-3xl font-semibold tracking-tight text-neutral-950">{{ $t('account.auth.createAccount') }}</h2>
      <p class="mt-3 text-sm leading-6 text-neutral-600">
        {{ $t('copy.saveYourDetailsForFasterCheckoutAndEasier_qiplu0') }}
      </p>
    </div>

    <UAlert
      v-if="apiError"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      :title="$t('copy.registrationFailed_vanu59')"
      :description="apiError"
    />

    <label for="register-email" class="block text-sm font-medium text-neutral-950">
      {{ $t('account.auth.emailAddress') }}
      <input
        id="register-email"
        v-model="email"
        type="email"
        autocomplete="email"
        class="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-base text-neutral-950 outline-none transition-colors placeholder:text-neutral-400 focus:border-neutral-950"
        :aria-invalid="Boolean(errors.email)"
        @keydown="emailCompletion.handleKeydown"
      >
    </label>
    <p
      v-if="emailCompletion.suggestion.value"
      class="-mt-3 text-xs text-neutral-500"
      aria-live="polite"
    >
      {{ $t('copy.pressTabToComplete_h2yivr') }} {{ emailCompletion.suggestion.value }}
    </p>
    <p v-if="errors.email" class="-mt-3 text-sm text-red-600">{{ errors.email }}</p>

    <label for="register-password" class="block text-sm font-medium text-neutral-950">
      {{ $t('account.auth.password') }}
      <input
        id="register-password"
        v-model="password"
        type="password"
        autocomplete="new-password"
        class="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-base text-neutral-950 outline-none transition-colors placeholder:text-neutral-400 focus:border-neutral-950"
        :aria-invalid="Boolean(errors.password)"
      >
    </label>
    <p v-if="errors.password" class="-mt-3 text-sm text-red-600">{{ errors.password }}</p>

    <label for="register-confirm-password" class="block text-sm font-medium text-neutral-950">
      {{ $t('account.auth.confirmPassword') }}
      <input
        id="register-confirm-password"
        v-model="confirmPassword"
        type="password"
        autocomplete="new-password"
        class="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-base text-neutral-950 outline-none transition-colors placeholder:text-neutral-400 focus:border-neutral-950"
        :aria-invalid="Boolean(errors.confirmPassword)"
      >
    </label>
    <p v-if="errors.confirmPassword" class="-mt-3 text-sm text-red-600">{{ errors.confirmPassword }}</p>

    <div class="text-sm text-neutral-600">
      {{ $t('copy.alreadyHaveAnAccount_nuf7je') }}
      <NuxtLinkLocale class="text-neutral-950 underline underline-offset-4 transition-colors hover:text-brand" :to="loginLink">
        {{ $t('account.auth.signIn') }}
      </NuxtLinkLocale>
    </div>

    <UButton
      type="submit"
      color="neutral"
      size="lg"
      block
      :loading="loading"
      :disabled="loading"
    >
      {{ $t('account.auth.createAccount') }}
    </UButton>
  </form>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  redirectTo?: string
}>(), {
  redirectTo: '/account',
})

const { register } = useAuth()
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const loading = ref(false)
const apiError = ref('')
const errors = reactive({
  email: '',
  password: '',
  confirmPassword: '',
})
const emailCompletion = useEmailDomainCompletion(email)

const loginLink = computed(() => {
  if (!props.redirectTo || props.redirectTo === '/account') return '/login'
  return { path: '/login', query: { redirect: props.redirectTo } }
})

function validateEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function errorMessage(error: unknown) {
  if (error instanceof Error && error.message) return error.message
  return 'We could not create your account right now. Please try again.'
}

async function onSubmit() {
  errors.email = ''
  errors.password = ''
  errors.confirmPassword = ''
  apiError.value = ''

  const trimmedEmail = email.value.trim()

  if (!trimmedEmail) errors.email = 'Please enter your email address.'
  else if (!validateEmail(trimmedEmail)) errors.email = 'Please enter a valid email address.'
  if (!password.value) errors.password = 'Please create a password.'
  else if (password.value.length < 6) errors.password = 'Use at least 6 characters.'
  if (!confirmPassword.value) errors.confirmPassword = 'Please confirm your password.'
  else if (password.value !== confirmPassword.value) errors.confirmPassword = 'Passwords do not match.'
  if (errors.email || errors.password || errors.confirmPassword) return

  loading.value = true
  try {
    await register({
      email: trimmedEmail,
      passWord: password.value,
      rePassWord: confirmPassword.value,
    }, { redirectTo: props.redirectTo })
  }
  catch (error) {
    apiError.value = errorMessage(error)
  }
  finally {
    loading.value = false
  }
}
</script>
