import { computed, reactive, ref } from 'vue'
import type { ContactAttachment, ContactFormErrors, ContactFormInput } from '~~/types/contact'
import { validateContactForm } from '~~/utils/contact'
import { contactImageBase64, CONTACT_IMAGE_TYPES } from '~~/utils/contact-image'
import { sendContactMessage } from '~~/services/api/contact'
import { useContactImages } from './useContactImages'

const emptyForm = (): ContactFormInput => ({ name: '', email: '', phone: '', category: '', subject: '', message: '', orderNumber: '', company: '' })

export function useContactForm(
  locale: () => string,
  send = sendContactMessage,
  captchaProvider: () => string = () => 'none',
) {
  const form = reactive(emptyForm())
  const errors = ref<ContactFormErrors>({})
  const submitting = ref(false)
  const sent = ref(false)
  const submitError = ref('')
  const captchaToken = ref('')
  const captchaReset = ref(0)
  const uploads = useContactImages()
  const busy = computed(() => submitting.value || uploads.processing.value)
  let lastFingerprint = ''
  let requestId = ''

  async function submitContact() {
    if (busy.value) return
    sent.value = false
    submitError.value = ''
    errors.value = validateContactForm(form)
    if (Object.keys(errors.value).length) return
    const requiresCaptcha = captchaProvider().trim() !== 'none'
    if (requiresCaptcha && !captchaToken.value) {
      submitError.value = 'captchaRequired'
      return
    }
    submitting.value = true
    try {
      const attachments = await Promise.all(uploads.images.value.map(async (image): Promise<ContactAttachment> => {
        const type = CONTACT_IMAGE_TYPES.find(type => type === image.file.type)
        if (!type) throw new Error('Invalid image type')
        return { filename: image.file.name, type, content: await contactImageBase64(image.file) }
      }))
      const language = locale()
      const fields: ContactFormInput = { ...form, locale: language === 'ja' || language === 'ko' ? language : 'en' }
      // Preserve the same id on an unchanged manual retry; the server also binds it to content.
      const fingerprint = JSON.stringify({ ...fields, images: uploads.images.value.map(image => image.id) })
      if (fingerprint !== lastFingerprint || !requestId) { requestId = crypto.randomUUID(); lastFingerprint = fingerprint }
      const result = await send({
        ...fields,
        ...(captchaToken.value ? { captchaToken: captchaToken.value } : {}),
        requestId,
        attachments,
      })
      if (result?.ok !== true) throw new Error('Missing delivery receipt')
      sent.value = true
      Object.assign(form, emptyForm())
      uploads.clearImages()
      lastFingerprint = ''; requestId = ''
    } catch (value) {
      const error = value as { data?: { data?: { code?: string; errors?: ContactFormErrors } } }
      const data = error?.data?.data
      const allowed = ['invalid', 'tooLarge', 'tooManyFiles', 'fileType', 'rateLimited', 'unavailable', 'sendFailed', 'captchaRequired', 'captchaFailed']
      submitError.value = data?.code && allowed.includes(data.code) ? data.code : 'sendFailed'
      if (data?.errors && typeof data.errors === 'object') errors.value = data.errors
    } finally {
      submitting.value = false
      captchaToken.value = ''
      captchaReset.value++
    }
  }
  return { form, errors, submitting, busy, sent, submitError, captchaToken, captchaReset, uploads, submitContact }
}
