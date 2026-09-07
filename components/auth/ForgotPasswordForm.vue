<template>
  <form class="space-y-5" novalidate @submit.prevent="onSubmit">
    <div>
      <p class="text-sm font-medium uppercase tracking-[0.16em] text-neutral-500">{{ $t('account.auth.passwordHelp') }}</p>
      <h2 class="mt-2 text-3xl font-semibold tracking-tight text-neutral-950">{{ $t('account.auth.resetPassword') }}</h2>
      <p class="mt-3 text-sm leading-6 text-neutral-600">
        {{ introText }}
      </p>
    </div>

    <UAlert
      v-if="successMessage"
      color="success"
      variant="soft"
      icon="i-lucide-circle-check"
      :title="successTitle"
      :description="successMessage"
    />

    <UAlert
      v-if="apiError"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      :title="$t('copy.requestFailed_1w9e247')"
      :description="apiError"
    />

    <label for="forgot-password-email" class="block text-sm font-medium text-neutral-950">
      {{ $t('account.auth.emailAddress') }}
      <input
        id="forgot-password-email"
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

    <template v-if="step === 'reset'">
      <label for="forgot-password-code" class="block text-sm font-medium text-neutral-950">
        {{ $t('copy.securityCode_z8e2zs') }}
        <input
          id="forgot-password-code"
          v-model="securityCode"
          type="text"
          autocomplete="one-time-code"
          inputmode="numeric"
          class="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-base text-neutral-950 outline-none transition-colors placeholder:text-neutral-400 focus:border-neutral-950"
          :aria-invalid="Boolean(errors.securityCode)"
        >
      </label>
      <p v-if="errors.securityCode" class="-mt-3 text-sm text-red-600">{{ errors.securityCode }}</p>

      <label for="forgot-password-new-password" class="block text-sm font-medium text-neutral-950">
        {{ $t('copy.newPassword_th3d82') }}
        <input
          id="forgot-password-new-password"
          v-model="password"
          type="password"
          autocomplete="new-password"
          class="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-base text-neutral-950 outline-none transition-colors placeholder:text-neutral-400 focus:border-neutral-950"
          :aria-invalid="Boolean(errors.password)"
        >
      </label>
      <p v-if="errors.password" class="-mt-3 text-sm text-red-600">{{ errors.password }}</p>

      <label for="forgot-password-confirm-password" class="block text-sm font-medium text-neutral-950">
        {{ $t('copy.confirmNewPassword_1f7shm2') }}
        <input
          id="forgot-password-confirm-password"
          v-model="confirmPassword"
          type="password"
          autocomplete="new-password"
          class="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-base text-neutral-950 outline-none transition-colors placeholder:text-neutral-400 focus:border-neutral-950"
          :aria-invalid="Boolean(errors.confirmPassword)"
        >
      </label>
      <p v-if="errors.confirmPassword" class="-mt-3 text-sm text-red-600">{{ errors.confirmPassword }}</p>

      <button
        type="button"
        class="text-sm text-neutral-600 underline underline-offset-4 transition-colors hover:text-neutral-950 disabled:opacity-50"
        :disabled="resendingCode || loading"
        @click="resendCode"
      >
        {{ resendingCode ? 'Sending code...' : 'Send code again' }}
      </button>
    </template>

    <div class="text-sm text-neutral-600">
      {{ $t('copy.rememberedYourPassword_c0k688') }}
      <NuxtLinkLocale class="text-neutral-950 underline underline-offset-4 transition-colors hover:text-brand" to="/login">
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
      {{ submitLabel }}
    </UButton>
  </form>
</template>

<script setup lang="ts">
type ForgotPasswordStep = 'request' | 'reset' | 'complete'

const { forgotPassword, resetPassword, rememberedAccount } = useAuth()
const step = ref<ForgotPasswordStep>('request')
const email = ref(rememberedAccount?.email ?? '')
const securityCode = ref('')
const password = ref('')
const confirmPassword = ref('')
const loading = ref(false)
const resendingCode = ref(false)
const apiError = ref('')
const successMessage = ref('')
const errors = reactive({
  email: '',
  securityCode: '',
  password: '',
  confirmPassword: '',
})
const emailCompletion = useEmailDomainCompletion(email)

const introText = computed(() => {
  if (step.value === 'complete') return 'Your password has been reset. You can now sign in with the new password.'
  if (step.value === 'reset') return 'Enter the security code from your email and choose a new password.'
  return 'Enter your account email and we will send a security code.'
})

const successTitle = computed(() => step.value === 'complete' ? 'Password reset' : 'Code sent')
const submitLabel = computed(() => {
  if (step.value === 'complete') return 'Password reset'
  if (step.value === 'reset') return 'Reset password'
  return 'Send security code'
})

function validateEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function errorMessage(error: unknown) {
  if (error instanceof Error && error.message) return error.message
  return 'We could not complete this password reset step right now. Please try again.'
}

function clearErrors() {
  errors.email = ''
  errors.securityCode = ''
  errors.password = ''
  errors.confirmPassword = ''
}

function validateEmailField() {
  const trimmedEmail = email.value.trim()

  if (!trimmedEmail) errors.email = 'Please enter your email address.'
  else if (!validateEmail(trimmedEmail)) errors.email = 'Please enter a valid email address.'

  return trimmedEmail
}

async function sendCode() {
  clearErrors()
  apiError.value = ''
  successMessage.value = ''

  const trimmedEmail = validateEmailField()
  if (errors.email) return false

  const response = await forgotPassword({ email: trimmedEmail })
  step.value = 'reset'
  successMessage.value = response.message || 'If this email is registered, a security code will be sent shortly.'
  return true
}

function validateResetFields() {
  const trimmedEmail = validateEmailField()
  const trimmedCode = securityCode.value.trim()

  if (!trimmedCode) errors.securityCode = 'Please enter the security code.'
  if (!password.value) errors.password = 'Please enter a new password.'
  else if (password.value.length < 6) errors.password = 'Use at least 6 characters.'
  if (!confirmPassword.value) errors.confirmPassword = 'Please confirm your new password.'
  else if (password.value !== confirmPassword.value) errors.confirmPassword = 'Passwords do not match.'

  return { trimmedEmail, trimmedCode }
}

async function resetWithCode() {
  clearErrors()
  apiError.value = ''
  successMessage.value = ''

  const { trimmedEmail, trimmedCode } = validateResetFields()
  if (errors.email || errors.securityCode || errors.password || errors.confirmPassword) return

  const response = await resetPassword({
    email: trimmedEmail,
    securityCode: trimmedCode,
    password: password.value,
  })
  step.value = 'complete'
  securityCode.value = ''
  password.value = ''
  confirmPassword.value = ''
  successMessage.value = response.message || 'Your password has been reset. You can now sign in.'
}

async function onSubmit() {
  if (step.value === 'complete') return
  loading.value = true
  try {
    if (step.value === 'request') await sendCode()
    else await resetWithCode()
  }
  catch (error) {
    apiError.value = errorMessage(error)
  }
  finally {
    loading.value = false
  }
}

async function resendCode() {
  if (resendingCode.value || loading.value) return

  resendingCode.value = true
  try {
    await sendCode()
  }
  catch (error) {
    apiError.value = errorMessage(error)
  }
  finally {
    resendingCode.value = false
  }
}
</script>
