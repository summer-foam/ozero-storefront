<template>
  <section class="border border-neutral-200 bg-white p-6">
    <h2 class="text-2xl font-semibold text-neutral-950">Contact</h2>
    <UFormField
      class="mt-5"
      name="email"
      label="Email address (for order notification)"
      :error="errors.email || undefined"
      :ui="{
        label: 'text-sm font-medium text-neutral-950',
        error: 'mt-2 text-sm text-red-600',
      }"
    >
      <UInput
        v-model="contact.email"
        type="email"
        autocomplete="email"
        color="neutral"
        fixed
        class="w-full"
        :ui="{
          base: 'h-12 rounded-none px-4 text-base ring-neutral-950 focus-visible:ring-brand focus-visible:outline-brand',
        }"
        @keydown="handleEmailKeydown"
      />
    </UFormField>
    <p v-if="emailSuggestion" class="mt-2 text-sm text-neutral-600">
      Press Tab to use {{ emailSuggestion }}
    </p>

    <label
      class="mt-4 flex items-start gap-3 text-sm text-neutral-800"
      for="checkout-accepts-marketing"
    >
      <input
        id="checkout-accepts-marketing"
        v-model="contact.acceptsMarketing"
        type="checkbox"
        class="mt-0.5 size-4 border border-neutral-500 accent-[var(--color-brand)]"
      >
      <span>Sign me up for OZERO emails. See our privacy policy for details.</span>
    </label>
  </section>
</template>

<script setup lang="ts">
import type { CheckoutContact } from '~~/types/checkout'
import type { CheckoutFieldErrors } from '~~/utils/checkout'

const contact = defineModel<CheckoutContact>('contact', { required: true })

defineProps<{
  errors: CheckoutFieldErrors<keyof CheckoutContact>
}>()

const email = computed({
  get: () => contact.value.email,
  set: value => {
    contact.value.email = value
  },
})
const {
  suggestion: emailSuggestion,
  handleKeydown: handleEmailKeydown,
} = useEmailDomainCompletion(email)
</script>
