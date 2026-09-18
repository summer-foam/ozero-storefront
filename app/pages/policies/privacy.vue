<template>
  <PolicyPage :content="policy" :error="Boolean(error)" :pending="pending" @retry="refresh()">
    <template #supplement>
      <section class="py-8">
        <h2 class="text-2xl font-semibold tracking-tight">{{ $t('content.turnstilePrivacy.title') }}</h2>
        <p class="mt-5 text-sm leading-7 text-neutral-600">{{ $t('content.turnstilePrivacy.description') }}</p>
        <p class="mt-4 text-sm leading-7">
          <a href="https://www.cloudflare.com/turnstile-privacy-policy/" class="text-neutral-950 underline underline-offset-4">
            {{ $t('content.turnstilePrivacy.link') }}
          </a>
        </p>
      </section>
    </template>
  </PolicyPage>
</template>

<script setup lang="ts">
const { policy, error, pending, refresh } = await useSupportPolicy('privacy')
</script>
