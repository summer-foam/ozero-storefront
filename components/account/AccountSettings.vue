<template>
  <div class="max-w-2xl">
    <section class="border border-neutral-200 bg-white p-5 sm:p-6">
      <div>
        <h2 class="text-2xl font-semibold tracking-tight text-neutral-950">{{ $t('account.profile.accountDetails') }}</h2>
        <p class="mt-2 text-sm leading-6 text-neutral-500">
          {{ $t('copy.reviewYourCoreAccountDetailsUseEditTo_1kqmgcl') }}
        </p>
      </div>

      <div class="mt-5 space-y-3">
        <UAlert
          v-if="profileMessage"
          color="success"
          variant="soft"
          icon="i-lucide-check"
          :title="$t('copy.profileUpdated_9if8at')"
          :description="profileMessage"
        />
        <UAlert
          v-if="profileError"
          color="error"
          variant="soft"
          icon="i-lucide-circle-alert"
          :title="$t('copy.couldNotUpdateProfile_1bbx4p5')"
          :description="profileError"
        />
        <UAlert
          v-if="passwordMessage"
          color="success"
          variant="soft"
          icon="i-lucide-check"
          :title="$t('copy.passwordRequestUpdated_eirwvu')"
          :description="passwordMessage"
        />
        <UAlert
          v-if="passwordError"
          color="error"
          variant="soft"
          icon="i-lucide-circle-alert"
          :title="$t('copy.couldNotUpdatePassword_96yrzh')"
          :description="passwordError"
        />
      </div>

      <dl class="mt-6 divide-y divide-neutral-200">
        <div class="flex items-start justify-between gap-4 py-4 first:pt-0">
          <div class="min-w-0">
            <dt class="text-base font-semibold text-neutral-950">{{ $t('account.profile.displayName') }}</dt>
            <dd class="mt-1 truncate text-sm text-neutral-700">{{ displayName }}</dd>
          </div>
          <Ubutton
            type="button"
            class="shrink-0 text-sm text-neutral-950 transition-colors hover:text-brand"
            :aria-label="$t('copy.editDisplayName_i73exu')"
            @click="openNameModal"
          >
            {{ $t('copy.edit_1i1lcq9') }}
          </Ubutton>
        </div>

        <div class="flex items-start justify-between gap-4 py-4">
          <div class="min-w-0">
            <dt class="text-base font-semibold text-neutral-950">{{ $t('account.auth.email') }}</dt>
            <dd class="mt-1 truncate text-sm text-neutral-700">{{ profile.email || 'No email on file' }}</dd>
          </div>
          <Ubutton
            type="button"
            class="shrink-0 text-sm text-neutral-950 transition-colors hover:text-brand"
            :aria-label="$t('copy.editEmail_12a3n7l')"
            @click="openEmailModal"
          >
            {{ $t('copy.edit_1i1lcq9') }}
          </Ubutton>
        </div>

        <div class="flex items-start justify-between gap-4 py-4 last:pb-0">
          <div class="min-w-0">
            <dt class="text-base font-semibold text-neutral-950">{{ $t('account.auth.password') }}</dt>
            <dd class="mt-1 text-sm tracking-[0.16em] text-neutral-700">************</dd>
          </div>
          <Ubutton
            type="button"
            class="shrink-0 text-sm text-neutral-950 transition-colors hover:text-brand"
            :aria-label="$t('copy.editPassword_r196sy')"
            @click="openPasswordModal"
          >
            {{ $t('copy.edit_1i1lcq9') }}
          </Ubutton>
        </div>
      </dl>
    </section>

    <UModal v-model:open="nameModalOpen" :close="false" :ui="{ content: 'sm:max-w-md' }">
      <template #content="{ close }">
        <form data-test="name-form" class="p-6" novalidate @submit.prevent="onNameSubmit(close)">
          <div class="flex items-start justify-between gap-4">
            <div>
              <h3 class="text-2xl font-semibold tracking-tight text-neutral-950">{{ $t('copy.editYourDisplayName_prf6cx') }}</h3>
              <div class="mt-3 h-1 w-6 bg-brand" />
            </div>
            <button type="button" class="modal-close" :aria-label="$t('copy.closeNameEditor_g68cpj')" @click="close">
              <UIcon name="i-lucide-x" class="size-5" />
            </button>
          </div>

          <label class="mt-5 block text-sm font-medium text-neutral-950" for="account-name-input">
            {{ $t('copy.displayName_lnzwr0') }}
            <input
              id="account-name-input"
              v-model="nameForm"
              class="account-input"
              autocomplete="name"
              :aria-invalid="Boolean(nameError)"
            >
          </label>
          <p v-if="nameError" class="mt-2 text-sm text-red-600">{{ nameError }}</p>

          <UButton
            type="submit"
            color="neutral"
            block
            class="mt-5"
            :loading="profileSaving"
            :disabled="profileSaving"
          >
            {{ $t('copy.saveName_2pzl5n') }}
          </UButton>
          <button type="button" class="modal-cancel" @click="close">{{ $t('account.auth.cancel') }}</button>
        </form>
      </template>
    </UModal>

    <UModal v-model:open="emailModalOpen" :close="false" :ui="{ content: 'sm:max-w-md' }">
      <template #content="{ close }">
        <form class="p-6" novalidate @submit.prevent>
          <div class="flex items-start justify-between gap-4">
            <div>
              <h3 class="text-2xl font-semibold tracking-tight text-neutral-950">{{ $t('copy.changeYourEmail_1b70x1w') }}</h3>
              <div class="mt-3 h-1 w-6 bg-brand" />
            </div>
            <button type="button" class="modal-close" :aria-label="$t('copy.closeEmailEditor_wn5yg4')" @click="close">
              <UIcon name="i-lucide-x" class="size-5" />
            </button>
          </div>

          <div class="mt-5 flex gap-3 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
            <UIcon name="i-lucide-triangle-alert" class="mt-0.5 size-5 shrink-0" />
            <p>{{ $t('copy.emailVerificationChangesNeedABackendEndpointBefore_1i2etc8') }}</p>
          </div>

          <label class="mt-5 block text-sm font-medium text-neutral-950" for="account-current-email">
            {{ $t('copy.currentEmailAddress_1f9hp6u') }}
            <input id="account-current-email" :value="profile.email" class="account-input bg-neutral-100 text-neutral-600" disabled>
          </label>

          <label class="mt-5 block text-sm font-medium text-neutral-950" for="account-new-email">
            {{ $t('copy.newEmailAddress_1fjsjc1') }}
            <input id="account-new-email" v-model="newEmail" class="account-input" autocomplete="email" type="email">
          </label>

          <UButton
            data-test="send-email-code"
            type="button"
            color="neutral"
            block
            class="mt-5"
            :disabled="true"
          >
            {{ $t('copy.sendOneTimePasscode_1tduqvx') }}
          </UButton>
          <button type="button" class="modal-cancel" @click="close">{{ $t('account.auth.cancel') }}</button>
        </form>
      </template>
    </UModal>

    <UModal v-model:open="passwordModalOpen" :close="false" :ui="{ content: 'sm:max-w-md' }">
      <template #content="{ close }">
        <div class="p-6">
          <div class="flex items-start justify-between gap-4">
            <div>
              <h3 class="text-2xl font-semibold tracking-tight text-neutral-950">{{ passwordTitle }}</h3>
              <div class="mt-3 h-1 w-6 bg-brand" />
            </div>
            <button type="button" class="modal-close" :aria-label="$t('copy.closePasswordEditor_rn56px')" @click="close">
              <UIcon name="i-lucide-x" class="size-5" />
            </button>
          </div>

          <div class="mt-5 flex gap-3 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
            <UIcon name="i-lucide-triangle-alert" class="mt-0.5 size-5 shrink-0" />
            <p>{{ $t('copy.forSecurityPurposesYouWillNeedToSign_vryzxp') }}</p>
          </div>

          <form
            v-if="passwordStep === 'request'"
            data-test="password-code-form"
            class="mt-5 space-y-5"
            novalidate
            @submit.prevent="requestPasswordCode"
          >
            <p class="text-sm leading-6 text-neutral-600">
              {{ $t('copy.weWillSendAOneTimeVerificationCode_1xokhen') }} <strong class="text-neutral-950">{{ profile.email }}</strong>.
            </p>
            <UButton
              type="submit"
              color="neutral"
              block
              :loading="passwordSaving"
              :disabled="passwordSaving || !profile.email"
            >
              {{ $t('copy.sendOneTimePasscode_1tduqvx') }}
            </UButton>
            <button type="button" class="modal-cancel" @click="close">{{ $t('account.auth.cancel') }}</button>
          </form>

          <form
            v-else-if="passwordStep === 'code'"
            data-test="password-code-continue"
            class="mt-5 space-y-5"
            novalidate
            @submit.prevent="continueToNewPassword"
          >
            <p class="text-sm leading-6 text-neutral-700">
              {{ $t('copy.checkYourInboxAOneTimeVerificationCode_17bv1qh') }}
              <strong class="text-neutral-950">{{ profile.email }}</strong>.
            </p>
            <label class="block text-sm font-medium text-neutral-950" for="password-security-code">
              {{ $t('copy.verificationCode_1kh9uwn') }}
              <input
                id="password-security-code"
                v-model="securityCode"
                class="account-input tracking-[0.16em]"
                autocomplete="one-time-code"
                inputmode="numeric"
                maxlength="12"
                :aria-invalid="Boolean(passwordValidationError)"
              >
            </label>
            <p v-if="passwordValidationError" class="text-sm text-red-600">{{ passwordValidationError }}</p>
            <UButton type="submit" color="neutral" block>{{ $t('account.auth.continue') }}</UButton>
            <button type="button" class="modal-cancel" @click="passwordStep = 'request'">{{ $t('account.auth.cancel') }}</button>
          </form>

          <form
            v-else-if="passwordStep === 'new'"
            data-test="password-reset-form"
            class="mt-5 space-y-5"
            novalidate
            @submit.prevent="submitNewPassword"
          >
            <label class="block text-sm font-medium text-neutral-950" for="password-new-password">
              {{ $t('copy.newPassword_th3d82') }}
              <input
                id="password-new-password"
                v-model="newPassword"
                class="account-input"
                autocomplete="new-password"
                type="password"
                :aria-invalid="Boolean(passwordValidationError)"
              >
            </label>
            <label class="block text-sm font-medium text-neutral-950" for="password-confirm-password">
              {{ $t('copy.confirmNewPassword_1f7shm2') }}
              <input
                id="password-confirm-password"
                v-model="confirmPassword"
                class="account-input"
                autocomplete="new-password"
                type="password"
                :aria-invalid="Boolean(passwordValidationError)"
              >
            </label>
            <p class="text-xs leading-5 text-neutral-500">
              {{ $t('copy.yourPasswordMustBeAtLeast8Characters_1mnkok6') }}
            </p>
            <p v-if="passwordValidationError" class="text-sm text-red-600">{{ passwordValidationError }}</p>
            <UButton
              type="submit"
              color="neutral"
              block
              :loading="passwordSaving"
              :disabled="passwordSaving"
            >
              {{ $t('copy.resetPassword_tf9iax') }}
            </UButton>
            <button type="button" class="modal-cancel" @click="passwordStep = 'code'">{{ $t('account.auth.cancel') }}</button>
          </form>

          <div v-else class="mt-5 space-y-5">
            <p class="text-sm leading-6 text-neutral-700">
              {{ $t('copy.yourResetRequestWasSubmittedYouWillBe_byjw68') }}
            </p>
            <UButton type="button" color="neutral" block @click="close">{{ $t('common.actions.close') }}</UButton>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import type { ResetPasswordRequest } from '~~/types/auth'
import type { UpdateAccountProfileRequest } from '~~/services/api/member'
import type { AccountProfile } from '~~/types/account'

type PasswordStep = 'request' | 'code' | 'new' | 'complete'

const props = defineProps<{
  profile: AccountProfile
  profileSaving?: boolean
  passwordSaving?: boolean
  profileError?: string
  passwordError?: string
  profileMessage?: string
  passwordMessage?: string
}>()

const emit = defineEmits<{
  updateProfile: [body: UpdateAccountProfileRequest]
  requestPasswordCode: [email: string]
  resetPassword: [body: ResetPasswordRequest]
}>()

const nameModalOpen = ref(false)
const emailModalOpen = ref(false)
const passwordModalOpen = ref(false)
const nameForm = ref('')
const nameError = ref('')
const newEmail = ref('')
const securityCode = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const passwordStep = ref<PasswordStep>('request')
const passwordValidationError = ref('')

const displayName = computed(() => props.profile.displayName || props.profile.userName || 'OZERO customer')
const passwordTitle = computed(() => {
  if (passwordStep.value === 'request') return 'Reset your password'
  if (passwordStep.value === 'code') return 'Enter your passcode'
  if (passwordStep.value === 'new') return 'Set a new password'
  return 'Password reset requested'
})

function normalizeDate(value: string) {
  if (!value) return ''
  return value.slice(0, 10)
}

function profilePayload(userName: string): UpdateAccountProfileRequest {
  return {
    userName,
    gender: props.profile.gender,
    birthday: normalizeDate(props.profile.birthday),
    tel: props.profile.tel,
    countryRegion: props.profile.countryRegion,
    photo: props.profile.photo,
  }
}

function openNameModal() {
  nameError.value = ''
  nameForm.value = displayName.value
  nameModalOpen.value = true
}

function openEmailModal() {
  newEmail.value = ''
  emailModalOpen.value = true
}

function openPasswordModal() {
  passwordStep.value = 'request'
  passwordValidationError.value = ''
  securityCode.value = ''
  newPassword.value = ''
  confirmPassword.value = ''
  passwordModalOpen.value = true
}

function onNameSubmit(close: () => void) {
  const nextName = nameForm.value.trim()
  nameError.value = ''

  if (!nextName) {
    nameError.value = 'Please enter a display name.'
    return
  }

  emit('updateProfile', profilePayload(nextName))
  close()
}

function requestPasswordCode() {
  passwordValidationError.value = ''
  if (!props.profile.email) {
    passwordValidationError.value = 'Your account needs an email address before password reset is available.'
    return
  }

  emit('requestPasswordCode', props.profile.email)
  passwordStep.value = 'code'
}

function continueToNewPassword() {
  const code = securityCode.value.trim()
  passwordValidationError.value = ''

  if (!code) {
    passwordValidationError.value = 'Please enter the verification code.'
    return
  }

  securityCode.value = code
  passwordStep.value = 'new'
}

function submitNewPassword() {
  passwordValidationError.value = ''

  if (!newPassword.value || !confirmPassword.value) {
    passwordValidationError.value = 'Please complete all password fields.'
    return
  }
  if (newPassword.value.length < 8 || !/\d/.test(newPassword.value)) {
    passwordValidationError.value = 'Use at least 8 characters and include a number.'
    return
  }
  if (newPassword.value !== confirmPassword.value) {
    passwordValidationError.value = 'Passwords do not match.'
    return
  }

  emit('resetPassword', {
    email: props.profile.email,
    securityCode: securityCode.value,
    password: newPassword.value,
  })
  passwordStep.value = 'complete'
  newPassword.value = ''
  confirmPassword.value = ''
}
</script>

<style scoped>
.account-input {
  margin-top: 0.5rem;
  height: 3rem;
  width: 100%;
  border: 1px solid rgb(10 10 10);
  background: white;
  padding: 0 1rem;
  font-size: 1rem;
  color: rgb(10 10 10);
  outline: none;
  transition: border-color 150ms ease;
}

.account-input:focus {
  border-color: rgb(10 10 10);
}

.modal-close {
  display: inline-flex;
  height: 2rem;
  width: 2rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  color: rgb(10 10 10);
}

.modal-cancel {
  margin: 1rem auto 0;
  display: block;
  font-size: 0.875rem;
  color: rgb(10 10 10);
  text-decoration: underline;
  text-underline-offset: 4px;
}
</style>
