import { buildContactApiPayload, hasContactHoneypot, validateContactForm } from '~~/utils/contact'
import type { ContactFormInput, ContactSubmitResponse } from '~~/types/contact'

function toContactInput(body: Record<string, unknown>): ContactFormInput {
  return {
    name: String(body.name ?? ''),
    email: String(body.email ?? ''),
    subject: String(body.subject ?? ''),
    message: String(body.message ?? ''),
    company: String(body.company ?? ''),
  }
}

export default defineEventHandler(async (event): Promise<ContactSubmitResponse> => {
  const body = await readBody<Record<string, unknown>>(event)
  const input = toContactInput(body ?? {})

  if (hasContactHoneypot(input)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Unable to submit this message.',
    })
  }

  const errors = validateContactForm(input)
  if (Object.keys(errors).length > 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Check the highlighted fields and try again.',
      data: { errors },
    })
  }

  const config = useRuntimeConfig()
  const apiBase = String(config.apiBase || config.public.apiBase || '').replace(/\/$/, '')

  if (!apiBase) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Contact service is not configured.',
    })
  }

  try {
    const result = await $fetch<{ msg?: string; message?: string }>(`${apiBase}/home/leaveword`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
      },
      body: buildContactApiPayload(input),
    })

    return {
      ok: true,
      message: String(result?.msg || result?.message || 'Thank you for your message.'),
    }
  }
  catch {
    throw createError({
      statusCode: 502,
      statusMessage: 'We could not send your message right now. Please try again later.',
    })
  }
})
