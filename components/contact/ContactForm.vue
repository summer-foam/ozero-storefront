<template>
  <form id="contact-form" ref="formElement" class="scroll-mt-24 border border-neutral-200 bg-white p-6 sm:p-8" :aria-label="$t('content.pages.contactCare')" novalidate :aria-busy="busy" @submit.prevent="emit('submit')">
    <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{{ $t('content.pages.sendMessage') }}</p>
    <h2 class="mt-2 text-3xl font-semibold tracking-tight">{{ $t('content.contact.heading') }}</h2>
    <p class="mt-3 text-sm leading-7 text-neutral-600">{{ $t('content.contact.intro') }}</p>
    <p v-if="Object.keys(errors).length" role="alert" class="mt-4 text-sm text-red-600">{{ $t('content.contact.errors.invalid') }}</p>

    <fieldset :disabled="busy" class="mt-8 min-w-0 space-y-5">
      <legend class="sr-only">{{ $t('content.contact.heading') }}</legend>
      <div class="grid gap-5 sm:grid-cols-2">
        <div v-for="field in identityFields" :key="field.key" :class="field.key === 'phone' ? 'sm:col-span-2' : ''">
          <label :for="`contact-${field.key}`" class="block text-sm font-medium">{{ $t(`content.contact.${field.key}`) }} {{ field.required ? '*' : `(${$t('content.contact.optional')})` }}
            <input
              :id="`contact-${field.key}`" :value="form[field.key]" :name="field.key" :type="field.type" :autocomplete="field.autocomplete" :required="field.required" :maxlength="field.max" class="contact-input"
              :aria-invalid="Boolean(errors[field.key])" :aria-describedby="errors[field.key] ? `contact-${field.key}-error` : undefined" @input="update(field.key, $event)">
          </label>
          <p v-if="errors[field.key]" :id="`contact-${field.key}-error`" class="mt-1 text-sm text-red-600">{{ fieldError(field.key) }}</p>
        </div>
      </div>

      <div>
        <label for="contact-category" class="block text-sm font-medium">{{ $t('content.contact.category') }} *
          <select id="contact-category" name="category" :value="form.category" required class="contact-input" :aria-invalid="Boolean(errors.category)" :aria-describedby="errors.category ? 'contact-category-error' : undefined" @change="update('category', $event)">
            <option value="">{{ $t('content.contact.chooseCategory') }}</option>
            <option v-for="option in CONTACT_CATEGORY_OPTIONS" :key="option.value" :value="option.value">{{ $t(`content.contact.categories.${option.value}`) }}</option>
          </select>
        </label>
        <p v-if="errors.category" id="contact-category-error" class="mt-1 text-sm text-red-600">{{ fieldError('category') }}</p>
      </div>

      <div>
        <label for="contact-subject" class="block text-sm font-medium">{{ $t('content.contact.subject') }} *
          <input id="contact-subject" name="subject" :value="form.subject" type="text" required maxlength="160" class="contact-input" :aria-invalid="Boolean(errors.subject)" :aria-describedby="errors.subject ? 'contact-subject-error' : undefined" @input="update('subject', $event)">
        </label>
        <p v-if="errors.subject" id="contact-subject-error" class="mt-1 text-sm text-red-600">{{ fieldError('subject') }}</p>
      </div>

      <div>
        <label for="contact-message" class="block text-sm font-medium">{{ $t('content.contact.message') }} *
          <textarea id="contact-message" name="message" :value="form.message" rows="6" required minlength="20" maxlength="5000" class="contact-input min-h-40 resize-y py-3" :aria-invalid="Boolean(errors.message)" :aria-describedby="errors.message ? 'contact-message-error' : undefined" @input="update('message', $event)" />
        </label>
        <p v-if="errors.message" id="contact-message-error" class="mt-1 text-sm text-red-600">{{ fieldError('message') }}</p>
      </div>

      <div class="border-y border-neutral-200 py-5">
        <label for="contact-images" class="block text-sm font-medium">{{ $t('content.contact.images') }} ({{ $t('content.contact.optional') }})
          <input id="contact-images" type="file" accept="image/jpeg,image/png,image/webp" multiple :disabled="busy || images.length >= 5" aria-describedby="contact-images-help contact-images-status" class="mt-3 block w-full min-w-0 text-sm font-normal text-neutral-600 file:mr-3 file:min-h-11 file:border file:border-neutral-300 file:bg-white file:px-4 file:font-medium file:text-neutral-950 hover:file:bg-neutral-50 disabled:opacity-50" @change="selectImages">
        </label>
        <p id="contact-images-help" class="mt-2 text-xs leading-6 text-neutral-500">{{ $t('content.contact.imageHelp') }}</p>
        <ul v-if="images.length" class="mt-4 space-y-2" :aria-label="$t('content.contact.images')">
          <li v-for="image in images" :key="image.id" class="flex min-w-0 items-center gap-3 bg-neutral-50 px-3 py-2">
            <UIcon name="i-lucide-image" class="size-5 shrink-0 text-neutral-500" />
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm" :title="image.file.name">{{ image.file.name }}</p>
              <p class="mt-1 text-xs text-neutral-500">{{ formatContactImageSize(image.originalBytes) }} → {{ formatContactImageSize(image.file.size) }}</p>
            </div>
            <button type="button" :aria-label="$t('content.contact.removeImage', { name: image.file.name })" class="flex min-h-11 min-w-11 items-center justify-center hover:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2" @click="emit('removeImage', image.id)"><UIcon name="i-lucide-x" class="size-4" /></button>
          </li>
        </ul>
        <div id="contact-images-status" aria-live="polite" class="mt-3 text-xs leading-6 text-neutral-600">
          <p v-if="processing" class="flex items-center gap-2"><UIcon name="i-lucide-loader-circle" class="size-4 animate-spin" />{{ $t('content.contact.compressing', progress) }}</p>
          <p v-else-if="images.length">{{ $t('content.contact.imageTotal', { count: images.length, size: formatContactImageSize(totalBytes) }) }}</p>
          <p v-if="uncompressed">{{ $t('content.contact.uncompressed') }}</p>
        </div>
        <p v-if="imageError" role="alert" class="mt-2 text-sm text-red-600">{{ $t(`content.contact.errors.${imageError}`) }}</p>
      </div>

      <div>
        <label for="contact-orderNumber" class="block text-sm font-medium">{{ $t('content.contact.orderNumber') }} ({{ $t('content.contact.optional') }})
          <input id="contact-orderNumber" name="orderNumber" :value="form.orderNumber" type="text" maxlength="64" class="contact-input" :aria-invalid="Boolean(errors.orderNumber)" :aria-describedby="errors.orderNumber ? 'contact-orderNumber-error' : undefined" @input="update('orderNumber', $event)">
        </label>
        <p v-if="errors.orderNumber" id="contact-orderNumber-error" class="mt-1 text-sm text-red-600">{{ fieldError('orderNumber') }}</p>
      </div>

      <label for="contact-company" class="absolute left-[-9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
        {{ $t('common.footer.company') }}
        <input id="contact-company" :value="form.company" type="text" name="company" autocomplete="off" tabindex="-1" @input="update('company', $event)">
      </label>

      <!-- Vendor UI belongs in this slot when CAPTCHA is enabled; no placeholder is rendered. -->
      <slot name="captcha" :set-token="(token: string) => emit('captchaToken', token)" :reset-key="captchaReset" :pending="busy" />

      <p class="text-xs leading-6 text-neutral-500">
        {{ $t('content.contact.privacyIntro') }}
        <NuxtLinkLocale to="/policies/privacy" class="underline underline-offset-2">{{ $t('content.policies.privacy') }}</NuxtLinkLocale>
        {{ $t('content.contact.and') }}
        <NuxtLinkLocale to="/policies/terms" class="underline underline-offset-2">{{ $t('content.policies.terms') }}</NuxtLinkLocale>.
      </p>
      <button type="submit" :disabled="busy || (captchaRequired && !captchaVerified)" class="inline-flex min-h-12 w-full items-center justify-center gap-2 bg-neutral-950 px-7 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
        <UIcon v-if="submitting" name="i-lucide-loader-circle" class="size-4 animate-spin" />
        {{ $t(submitting ? 'content.contact.sending' : 'content.contact.submit') }}
      </button>
    </fieldset>

    <p v-if="sent" class="mt-5 border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800" role="status">{{ $t('content.contact.success') }}</p>
    <p v-if="submitError" class="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{{ $t(`content.contact.errors.${submitError}`) }}</p>
  </form>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import type { ContactFormErrors, ContactFormInput } from '~~/types/contact'
import type { ContactSelectedImage } from '~~/composables/useContactImages'
import { CONTACT_CATEGORY_OPTIONS } from '~~/utils/contact'
import { formatContactImageSize } from '~~/utils/contact-image'

const props = defineProps<{
  form: ContactFormInput; errors: ContactFormErrors; images: ContactSelectedImage[]; busy: boolean
  submitting: boolean; processing: boolean; progress: { current: number; total: number }; totalBytes: number
  imageError: string; uncompressed: boolean; sent: boolean; submitError: string; captchaReset: number
  captchaRequired: boolean; captchaVerified: boolean
}>()
const emit = defineEmits<{
  update: [field: keyof ContactFormInput, value: string]; submit: []; addImages: [files: File[]]
  removeImage: [id: number]; captchaToken: [token: string]
}>()
const { t } = useI18n()
const formElement = ref<HTMLFormElement>()
watch(() => props.errors, async errors => {
  if (!Object.keys(errors).length) return
  await nextTick()
  formElement.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
})
const identityFields = [
  { key: 'name', type: 'text', autocomplete: 'name', required: true, max: 100 },
  { key: 'email', type: 'email', autocomplete: 'email', required: true, max: 254 },
  { key: 'phone', type: 'tel', autocomplete: 'tel', required: false, max: 40 },
] as const
function update(field: keyof ContactFormInput, event: Event) { emit('update', field, (event.target as HTMLInputElement).value) }
function fieldError(field: keyof ContactFormErrors) {
  const code = props.errors[field]
  return t(`content.contact.errors.${['required', 'email', 'category', 'tooLong', 'messageShort', 'invalid'].includes(code || '') ? code : 'invalid'}`)
}
function selectImages(event: Event) {
  const input = event.target as HTMLInputElement
  emit('addImages', Array.from(input.files || []))
  input.value = ''
}
</script>

<style scoped>
@reference "../../app/assets/css/main.css";
.contact-input { @apply mt-2 block min-h-12 w-full border border-neutral-300 bg-white px-4 text-base font-normal outline-none transition focus:border-neutral-950 focus:ring-1 focus:ring-neutral-950 disabled:bg-neutral-50; }
</style>
