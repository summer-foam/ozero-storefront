<template>
  <form class="space-y-5" novalidate @submit.prevent="onSubmit">
    <div>
      <p class="text-sm font-medium uppercase tracking-[0.16em] text-neutral-500">Account</p>
      <h2 class="mt-2 text-3xl font-semibold tracking-tight text-neutral-950">Sign in</h2>
      <p class="mt-3 text-sm leading-6 text-neutral-600">
        Access order history, saved details and faster checkout.
      </p>
    </div>

    <UAlert
      v-if="apiError"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      title="Sign in failed"
      :description="apiError"
    />

    <label for="login-email" class="block text-sm font-medium text-neutral-950">
      Email address
      <input
        id="login-email"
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
      Press Tab to complete {{ emailCompletion.suggestion.value }}
    </p>
    <p v-if="errors.email" class="-mt-3 text-sm text-red-600">{{ errors.email }}</p>

    <label for="login-password" class="block text-sm font-medium text-neutral-950">
      Password
      <input
        id="login-password"
        v-model="password"
        type="password"
        autocomplete="current-password"
        class="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-base text-neutral-950 outline-none transition-colors placeholder:text-neutral-400 focus:border-neutral-950"
        :aria-invalid="Boolean(errors.password)"
      >
    </label>
    <p v-if="errors.password" class="-mt-3 text-sm text-red-600">{{ errors.password }}</p>

    <div class="flex items-center justify-between gap-4 text-sm">
      <NuxtLink class="text-neutral-600 underline underline-offset-4 transition-colors hover:text-neutral-950" to="/forgot-password">
        Forgot password?
      </NuxtLink>
      <NuxtLink class="text-neutral-950 underline underline-offset-4 transition-colors hover:text-brand" :to="registerLink">
        Create account
      </NuxtLink>
    </div>

    <UButton
      type="submit"
      color="neutral"
      size="lg"
      block
      :loading="loading"
      :disabled="loading"
    >
      Sign in
    </UButton>
  </form>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  redirectTo?: string
}>(), {
  redirectTo: '/account',
})

const { login, rememberedAccount } = useAuth()
const email = ref(rememberedAccount?.email ?? '')
const password = ref('')
const loading = ref(false)
const apiError = ref('')
const errors = reactive({
  email: '',
  password: '',
})
const emailCompletion = useEmailDomainCompletion(email)

const registerLink = computed(() => {
  if (!props.redirectTo || props.redirectTo === '/account') return '/register'
  return { path: '/register', query: { redirect: props.redirectTo } }
})

function validateEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function errorMessage(error: unknown) {
  if (error instanceof Error && error.message) return error.message
  return 'We could not sign you in right now. Please check your details and try again.'
}

async function onSubmit() {
  errors.email = ''
  errors.password = ''
  apiError.value = ''

  const trimmedEmail = email.value.trim()

  if (!trimmedEmail) errors.email = 'Please enter your email address.'
  else if (!validateEmail(trimmedEmail)) errors.email = 'Please enter a valid email address.'
  if (!password.value) errors.password = 'Please enter your password.'
  if (errors.email || errors.password) return

  loading.value = true
  try {
    await login({ email: trimmedEmail, password: password.value }, { redirectTo: props.redirectTo })
  }
  catch (error) {
    apiError.value = errorMessage(error)
  }
  finally {
    loading.value = false
  }
}
</script>
