<template>
  <main class="bg-white text-neutral-950">
    <section class="border-b border-neutral-200 bg-neutral-100">
      <div class="container grid gap-10 py-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:py-20">
        <div class="max-w-2xl">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Contact OZERO</p>
          <h1 class="mt-5 text-4xl font-semibold leading-none tracking-tight sm:text-5xl lg:text-6xl">
            How can we help?
          </h1>
          <p class="mt-6 max-w-xl text-base leading-8 text-neutral-600">
            Whether you are tracking an order, choosing the right glove, or sorting out a return, send us the details and our customer care team will help route the next step.
          </p>
          <div class="mt-8 grid gap-3 sm:grid-cols-2">
            <NuxtLink
              v-for="shortcut in supportShortcuts"
              :key="shortcut.title"
              :to="shortcut.to"
              class="group border border-neutral-300 bg-white p-5 text-left transition hover:border-neutral-950 active:scale-[0.98]"
            >
              <UIcon :name="shortcut.icon" class="size-5 text-brand" />
              <h2 class="mt-4 text-sm font-semibold">{{ shortcut.title }}</h2>
              <p class="mt-2 text-sm leading-6 text-neutral-600">{{ shortcut.body }}</p>
              <span class="mt-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-950">
                {{ shortcut.label }}
                <UIcon name="i-lucide-arrow-right" class="size-4 transition group-hover:translate-x-0.5" />
              </span>
            </NuxtLink>
          </div>
        </div>

        <div class="relative min-h-[360px] overflow-hidden">
          <NuxtImg
            src="/generated/contact-support-winter-care.png"
            alt="Customer preparing winter gloves near a laptop and package on a snowy morning"
            class="absolute inset-0 h-full w-full object-cover"
            sizes="sm:100vw lg:55vw"
          />
        </div>
      </div>
    </section>

    <section class="container grid gap-10 py-16 lg:grid-cols-[1fr_0.75fr] lg:py-24">
      <form
        id="contact-form"
        class="border border-neutral-200 bg-white p-6 sm:p-8"
        aria-label="Contact customer care"
        novalidate
        @submit.prevent="submitContact"
      >
        <div class="flex flex-col gap-2">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">Send a message</p>
          <h2 class="text-3xl font-semibold leading-tight tracking-tight">Tell us what is going on.</h2>
          <p class="max-w-2xl text-sm leading-7 text-neutral-600">
            Include your order number if you have one. Do not include payment card details or passwords.
          </p>
        </div>

        <div class="mt-8 grid gap-5 sm:grid-cols-2">
          <label for="contact-name" class="block text-sm font-medium text-neutral-950">
            Name
            <input
              id="contact-name"
              v-model="form.name"
              type="text"
              autocomplete="name"
              class="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-base outline-none transition focus:border-neutral-950"
              :aria-invalid="Boolean(errors.name)"
            >
            <span v-if="errors.name" class="mt-1 block text-sm text-red-600">{{ errors.name }}</span>
          </label>

          <label for="contact-email" class="block text-sm font-medium text-neutral-950">
            Email
            <input
              id="contact-email"
              v-model="form.email"
              type="email"
              autocomplete="email"
              class="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-base outline-none transition focus:border-neutral-950"
              :aria-invalid="Boolean(errors.email)"
            >
            <span v-if="errors.email" class="mt-1 block text-sm text-red-600">{{ errors.email }}</span>
          </label>
        </div>

        <label for="contact-subject" class="mt-5 block text-sm font-medium text-neutral-950">
          Topic
          <select
            id="contact-subject"
            v-model="form.subject"
            class="mt-2 h-12 w-full border border-neutral-300 bg-white px-4 text-base outline-none transition focus:border-neutral-950"
            :aria-invalid="Boolean(errors.subject)"
          >
            <option value="">Choose a topic</option>
            <option
              v-for="option in CONTACT_SUBJECT_OPTIONS"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </option>
          </select>
          <span v-if="errors.subject" class="mt-1 block text-sm text-red-600">{{ errors.subject }}</span>
        </label>

        <label for="contact-message" class="mt-5 block text-sm font-medium text-neutral-950">
          Message
          <textarea
            id="contact-message"
            v-model="form.message"
            rows="6"
            class="mt-2 w-full resize-y border border-neutral-300 bg-white px-4 py-3 text-base outline-none transition focus:border-neutral-950"
            :aria-invalid="Boolean(errors.message)"
          />
          <span v-if="errors.message" class="mt-1 block text-sm text-red-600">{{ errors.message }}</span>
        </label>

        <label for="contact-company" class="absolute left-[-9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
          Company
          <input
            id="contact-company"
            v-model="form.company"
            type="text"
            name="company"
            autocomplete="organization"
            tabindex="-1"
          >
        </label>

        <div class="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
          <button
            type="submit"
            :disabled="submitting"
            class="inline-flex h-12 items-center justify-center gap-2 bg-neutral-950 px-7 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.98]"
          >
            <UIcon v-if="submitting" name="i-lucide-loader-circle" class="size-4 animate-spin" />
            {{ submitting ? 'Sending' : 'Send message' }}
          </button>
          <p class="text-xs leading-6 text-neutral-500">
            We use your details only to respond to your request.
          </p>
        </div>

        <p
          v-if="submitMessage"
          class="mt-5 border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
          role="status"
          aria-live="polite"
        >
          {{ submitMessage }}
        </p>
        <p
          v-if="submitError"
          class="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {{ submitError }}
        </p>
      </form>

      <aside class="flex flex-col gap-6">
        <section class="border border-neutral-200 p-6">
          <UIcon name="i-lucide-clock-3" class="size-5 text-brand" />
          <h2 class="mt-4 text-lg font-semibold">Customer Care hours</h2>
          <p class="mt-3 text-sm leading-7 text-neutral-600">
            Monday-Friday, 9:00 AM-6:00 PM Pacific Time. Messages sent after hours are reviewed on the next business day.
          </p>
        </section>

        <section class="border border-neutral-200 p-6">
          <UIcon name="i-lucide-map-pin" class="size-5 text-brand" />
          <h2 class="mt-4 text-lg font-semibold">Service area</h2>
          <p class="mt-3 text-sm leading-7 text-neutral-600">
            OZERO is an online storefront serving overseas customers. We do not publish a walk-in retail address here; order and product support starts through this form.
          </p>
        </section>

        <section class="border border-neutral-200 p-6">
          <UIcon name="i-lucide-shield-check" class="size-5 text-brand" />
          <h2 class="mt-4 text-lg font-semibold">What to include</h2>
          <ul class="mt-3 space-y-2 text-sm leading-7 text-neutral-600">
            <li v-for="item in messageTips" :key="item" class="flex gap-2">
              <span class="mt-3 size-1.5 shrink-0 bg-brand" />
              <span>{{ item }}</span>
            </li>
          </ul>
        </section>
      </aside>
    </section>
  </main>
</template>

<script setup lang="ts">
import type { ContactFormErrors, ContactFormInput, ContactSubmitResponse } from '~~/types/contact'

interface ContactRequestError {
  data?: {
    data?: { errors?: ContactFormErrors }
    statusMessage?: string
  }
  statusMessage?: string
}

const supportShortcuts = [
  {
    icon: 'i-lucide-package-search',
    title: 'Order support',
    body: 'Questions about tracking, delivery timing, checkout, or changing an order.',
    label: 'Use the form',
    to: '#contact-form',
  },
  {
    icon: 'i-lucide-message-circle-question',
    title: 'Product advice',
    body: 'Help choosing warmth level, fit, grip texture, touchscreen use, or care.',
    label: 'Ask a specialist',
    to: '#contact-form',
  },
]

const messageTips = [
  'Order number, if your question is order related.',
  'Product name, size, color, and use case for product advice.',
  'Photos can be requested by support after the first message if needed.',
]

const form = reactive<ContactFormInput>({
  name: '',
  email: '',
  subject: 'order-support',
  message: '',
  company: '',
})

const errors = ref<ContactFormErrors>({})
const submitting = ref(false)
const submitMessage = ref('')
const submitError = ref('')

async function submitContact() {
  submitMessage.value = ''
  submitError.value = ''
  errors.value = validateContactForm(form)

  if (Object.keys(errors.value).length > 0) return

  submitting.value = true
  try {
    const result = await $fetch<ContactSubmitResponse>('/api/contact', {
      method: 'POST',
      body: { ...form },
    })

    submitMessage.value = result.message
    form.message = ''
  }
  catch (error: unknown) {
    const requestError = error as ContactRequestError
    const responseErrors = requestError.data?.data?.errors
    if (responseErrors && typeof responseErrors === 'object') {
      errors.value = responseErrors
    }
    submitError.value = String(requestError.data?.statusMessage || requestError.statusMessage || 'We could not send your message right now. Please try again later.')
  }
  finally {
    submitting.value = false
  }
}

useSeoMeta({
  title: 'Contact OZERO Customer Care',
  description: 'Contact OZERO for order support, product advice, shipping, returns, and general customer care questions.',
  ogTitle: 'Contact OZERO',
  ogDescription: 'Get help from OZERO customer care for orders, products, shipping, returns, and glove advice.',
  ogImage: '/generated/contact-support-winter-care.png',
})
</script>
