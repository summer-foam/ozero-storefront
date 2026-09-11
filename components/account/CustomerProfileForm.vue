<template>
  <div class="space-y-8">
    <form data-test="profile-form" class="account-form max-w-2xl space-y-5" @submit.prevent="save">
      <div class="grid gap-4 sm:grid-cols-2">
        <label for="customer-first-name">{{ $t('account.portal.firstName') }}<input id="customer-first-name" v-model="form.firstName" maxlength="100" autocomplete="given-name"></label>
        <label for="customer-last-name">{{ $t('account.portal.lastName') }}<input id="customer-last-name" v-model="form.lastName" maxlength="100" autocomplete="family-name"></label>
        <label for="customer-nickname">{{ $t('account.portal.nickname') }}<input id="customer-nickname" v-model="form.nickname" maxlength="100" autocomplete="nickname"></label>
        <label for="customer-birthday">{{ $t('account.portal.birthday') }}<input id="customer-birthday" v-model="form.birthday" type="date" :max="today" autocomplete="bday"></label>
        <label for="customer-gender">{{ $t('account.portal.gender') }}<select id="customer-gender" v-model="form.gender"><option v-for="gender in genders" :key="gender" :value="gender">{{ $t(`account.portal.gender_${gender || 'empty'}`) }}</option></select></label>
      </div>
      <label for="customer-marketing" class="flex items-center gap-3"><input id="customer-marketing" v-model="form.acceptsMarketing" type="checkbox">{{ $t('account.portal.marketing') }}</label>
      <UAlert v-if="validationError" color="error" :title="$t(validationError)" />
      <UButton type="submit" color="neutral" :loading="busy && activeAction === 'save'" :disabled="busy">{{ $t('account.portal.saveProfile') }}</UButton>
    </form>

    <section class="account-form max-w-2xl border-t border-neutral-200 pt-7">
      <h2 class="text-lg font-semibold">{{ $t('account.portal.changeEmail') }}</h2>
      <p class="mt-2 text-sm text-neutral-600">{{ profile.email }}</p>
      <p class="mt-2 text-sm text-neutral-600">{{ $t('account.portal.emailHelp') }}</p>
      <form class="mt-5 space-y-4" @submit.prevent="startEmail">
        <label for="customer-new-email">{{ $t('account.portal.newEmail') }}<input id="customer-new-email" v-model="newEmail" required type="email" maxlength="254" autocomplete="email" :disabled="Boolean(emailChallenge)"></label>
        <UButton type="submit" color="neutral" variant="outline" :loading="busy && activeAction === 'send'" :disabled="busy || Boolean(emailChallenge && now < emailChallenge.resendAt)">{{ $t(emailChallenge ? 'account.portal.resendCodes' : 'account.portal.sendCodes') }}</UButton>
      </form>
      <UButton v-if="emailChallenge" class="mt-3" type="button" color="neutral" variant="ghost" :disabled="busy" @click="$emit('resetEmail')">{{ $t('account.portal.changeEmailTarget') }}</UButton>
      <form v-if="emailChallenge" data-test="email-verify" class="mt-5 space-y-4" @submit.prevent="verifyEmail">
        <p class="text-sm text-neutral-600" role="status">{{ $t(now >= emailChallenge.expiresAt ? 'account.portal.codesExpired' : 'account.portal.codesSent') }}</p>
        <div class="grid gap-4 sm:grid-cols-2">
          <label for="customer-old-code">{{ $t('account.portal.oldCode') }}<input id="customer-old-code" v-model="oldCode" inputmode="numeric" autocomplete="off" maxlength="6"></label>
          <label for="customer-new-code">{{ $t('account.portal.newCode') }}<input id="customer-new-code" v-model="newCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>
        </div>
        <UAlert v-if="emailError" color="error" :title="$t('account.portal.codeValidation')" />
        <UButton type="submit" color="neutral" :loading="busy && activeAction === 'verify'" :disabled="busy || now >= emailChallenge.expiresAt">{{ $t('account.portal.verifyEmail') }}</UButton>
      </form>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { CustomerProfile, CustomerProfileInput } from '~~/types/customer-profile'
const props = defineProps<{ profile: CustomerProfile; busy?: boolean; emailChallenge?: { requestId: string; expiresAt: number; resendAt: number; newEmail?: string } | null }>()
const emit = defineEmits<{
  resetEmail: []
  save: [input: CustomerProfileInput]
  startEmail: [email: string]
  verifyEmail: [input: { requestId: string; oldCode: string; newCode: string }]
}>()
const genders = ['', 'female', 'male', 'non_binary', 'prefer_not_to_say'] as const
const fields = (profile: CustomerProfile): CustomerProfileInput => ({ firstName: profile.firstName, lastName: profile.lastName, nickname: profile.nickname, birthday: profile.birthday, gender: profile.gender, acceptsMarketing: profile.acceptsMarketing })
const form = reactive(fields(props.profile))
watch(() => props.profile, value => Object.assign(form, fields(value)))
const today = new Date().toISOString().slice(0, 10)
const validationError = ref('')
const activeAction = ref<'save' | 'send' | 'verify' | null>(null)
const newEmail = ref(props.emailChallenge?.newEmail || '')
const oldCode = ref('')
const newCode = ref('')
const emailError = ref(false)
const now = ref(Date.now())
let clock: ReturnType<typeof setInterval> | undefined
onMounted(() => { clock = setInterval(() => { now.value = Date.now() }, 1000) })
onBeforeUnmount(() => { if (clock) clearInterval(clock) })
watch(() => props.emailChallenge?.requestId, () => { if (props.emailChallenge?.newEmail) newEmail.value = props.emailChallenge.newEmail; oldCode.value = ''; newCode.value = ''; emailError.value = false })
function save() {
  if (props.busy) return
  validationError.value = ''
  if (form.birthday && (form.birthday > today || !/^\d{4}-\d{2}-\d{2}$/.test(form.birthday))) { validationError.value = 'account.portal.invalidBirthday'; return }
  activeAction.value = 'save'
  emit('save', { ...form })
}
function startEmail() {
  if (props.busy || !newEmail.value.trim()) return
  activeAction.value = 'send'
  emit('startEmail', newEmail.value.trim())
}
function verifyEmail() {
  emailError.value = !/^\d{6}$/.test(oldCode.value) || !/^\d{6}$/.test(newCode.value)
  if (!props.busy && !emailError.value && props.emailChallenge && now.value < props.emailChallenge.expiresAt) {
    activeAction.value = 'verify'
    emit('verifyEmail', { requestId: props.emailChallenge.requestId, oldCode: oldCode.value, newCode: newCode.value })
  }
}
</script>

<style scoped>
.account-form label { display: block; font-size: .875rem; font-weight: 500; }
.account-form input:not([type=checkbox]), .account-form select { display: block; width: 100%; margin-top: .5rem; padding: .7rem .8rem; min-height: 44px; border: 1px solid #d4d4d4; background: white; border-radius: .25rem; font-size: 1rem; }
.account-form input:focus, .account-form select:focus { outline: 2px solid #171717; outline-offset: 2px; }
.account-form input[type=checkbox] { width: 1.1rem; height: 1.1rem; margin-right: .5rem; }
.account-form input:disabled { background: #f5f5f5; }
</style>
