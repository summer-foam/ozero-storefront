<template>
  <AccountLayout
    :title="$t('account.nav.settings')"
    description="Update your profile details and password."
  >
    <UAlert
      v-if="loadError"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      :title="$t('copy.settingsUnavailable_1kzn0xe')"
      description="We could not load your profile right now. Please try again."
    />

    <AccountSettings
      v-else-if="profile"
      :profile="profile"
      :profile-saving="profileSaving"
      :password-saving="passwordSaving"
      :profile-error="profileError"
      :password-error="passwordError"
      :profile-message="profileMessage"
      :password-message="passwordMessage"
      @update-profile="updateProfile"
      @request-password-code="requestPasswordCode"
      @reset-password="resetPassword"
    />

    <EmptyState
      v-else
      icon="i-lucide-loader"
      :title="$t('copy.loadingSettings_1yw69i0')"
      description="Your profile is being prepared."
      class="border border-neutral-200"
    />
  </AccountLayout>
</template>

<script setup lang="ts">
import type { ResetPasswordRequest } from '~~/types/auth'
import type { UpdateAccountProfileRequest } from '~~/services/api/member'

const account = useAccount()
const storefront = useStorefrontMarket()
const auth = useAuth()
const localePath = useLocalePath()
const profileSaving = ref(false)
const passwordSaving = ref(false)
const profileError = ref('')
const passwordError = ref('')
const profileMessage = ref('')
const passwordMessage = ref('')

useSeoMeta({
  title: 'Account Settings',
  description: 'Update your OZERO account profile and password.',
  robots: 'noindex,nofollow',
})

await account.ensureAccountSession()

const {
  data: profile,
  error: loadError,
  refresh,
} = await useAsyncData(
  () => storefront.cacheKey('account-profile'),
  () => account.loadProfile(),
  { watch: [storefront.market] },
)

async function updateProfile(body: UpdateAccountProfileRequest) {
  profileSaving.value = true
  profileError.value = ''
  profileMessage.value = ''
  try {
    await account.submitProfile(body)
    profileMessage.value = 'Your profile has been updated.'
    await refresh()
  }
  catch (error) {
    profileError.value = error instanceof Error && error.message
      ? error.message
      : 'Please check your profile details and try again.'
  }
  finally {
    profileSaving.value = false
  }
}

async function requestPasswordCode(email: string) {
  passwordSaving.value = true
  passwordError.value = ''
  passwordMessage.value = ''
  try {
    const response = await auth.forgotPassword({ email })
    passwordMessage.value = response.message || 'Please check the security code in your email.'
  }
  catch (error) {
    passwordError.value = error instanceof Error && error.message
      ? error.message
      : 'We could not send a verification code right now. Please try again.'
  }
  finally {
    passwordSaving.value = false
  }
}

async function resetPassword(body: ResetPasswordRequest) {
  passwordSaving.value = true
  passwordError.value = ''
  passwordMessage.value = ''
  try {
    await auth.resetPassword(body)
    passwordMessage.value = 'Your password has been reset. Please sign in again.'
  }
  catch (error) {
    passwordError.value = error instanceof Error && error.message
      ? error.message
      : 'Please check your verification code and password, then try again.'
    return
  }
  finally {
    passwordSaving.value = false
  }

  try {
    await auth.logout()
  }
  catch {
    await navigateTo(localePath('/login'))
  }
}
</script>
