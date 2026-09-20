<template>
  <div class="flex flex-col items-center gap-1">
    <button
      type="button"
      class="rounded-sm text-xs text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-wait disabled:opacity-60"
      :disabled="pending || saving"
      :aria-busy="pending"
      @click="showPreferences"
    >
      {{ $t('common.footer.cookieSettings') }}
    </button>
    <p v-if="error" role="alert" class="text-xs text-red-200">
      {{ $t('common.footer.cookieSettingsError') }}
    </p>
    <CookieConsentBanner
      v-if="bannerVisible"
      :open="!preferencesOpen"
      :busy="pending || saving"
      :error="saveError ? saveErrorMessage : error ? $t('common.footer.cookieSettingsError') : undefined"
      @accept="acceptAll"
      @reject="rejectAll"
      @customize="showPreferences"
    />
    <UModal
      :open="preferencesOpen"
      :title="$t('common.cookiePreferences.title')"
      :description="$t('common.cookiePreferences.description')"
      :dismissible="!saving"
      :close="!saving"
      :content="{ onCloseAutoFocus: onPreferencesCloseAutoFocus }"
      :ui="{ content: 'sm:max-w-lg', footer: 'justify-end' }"
      @update:open="value => { if (!saving) preferencesOpen = value }"
    >
      <template #body>
        <div class="space-y-6" :aria-busy="saving">
          <label :for="`${preferenceId}-necessary`" class="flex items-start gap-3 text-sm text-neutral-950">
            <input :id="`${preferenceId}-necessary`" type="checkbox" name="necessary" checked disabled class="mt-1 size-4 shrink-0 accent-neutral-950">
            <span>
              <span class="block font-medium">{{ $t('common.cookiePreferences.necessary') }}</span>
              <span class="mt-1 block leading-6 text-neutral-600">{{ $t('common.cookiePreferences.necessaryDescription') }}</span>
            </span>
          </label>
          <label v-for="category in categories" :key="category" :for="`${preferenceId}-${category}`" class="flex items-start gap-3 text-sm text-neutral-950">
            <input
              :id="`${preferenceId}-${category}`"
              v-model="preferences[category]"
              type="checkbox"
              :name="category"
              :disabled="saving"
              class="mt-1 size-4 shrink-0 accent-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
            <span>
              <span class="block font-medium">{{ $t(`common.cookiePreferences.${category}`) }}</span>
              <span class="mt-1 block leading-6 text-neutral-600">{{ $t(`common.cookiePreferences.${category}Description`) }}</span>
            </span>
          </label>
          <NuxtLink
            :to="localePath('/policies/privacy')"
            class="inline-block text-sm text-neutral-950 underline underline-offset-4"
            @click="openPrivacyPolicy"
          >
            {{ $t('common.footer.privacy') }}
          </NuxtLink>
          <p v-if="saveError" role="alert" class="text-sm text-red-700">{{ saveErrorMessage }}</p>
        </div>
      </template>
      <template #footer>
        <UButton data-test="cookie-cancel" color="neutral" variant="outline" :disabled="saving" @click="() => { preferencesOpen = false }">
          {{ $t('common.actions.close') }}
        </UButton>
        <UButton data-test="cookie-save" color="neutral" :loading="saving" :disabled="saving" @click="savePreferences">
          {{ $t('common.cookiePreferences.save') }}
        </UButton>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import CookieConsentBanner from './CookieConsentBanner.vue'
const { pending, error, showPreferences, preferences, preferencesOpen, saving, saveError, savePreferences, bannerVisible, acceptAll, rejectAll } = useTrackingConsent()
const { t } = useI18n()
const saveErrorMessage = computed(() => t(saveError.value?.name === 'ShopifyPrivacySavePendingError'
  ? 'common.cookiePreferences.savePending'
  : 'common.cookiePreferences.saveError'))
const localePath = useLocalePath()
const route = useRoute()
let scrollToPolicyTop = false
const preferenceId = useId()
const categories = ['preferences', 'analytics', 'marketing'] as const

function openPrivacyPolicy() {
  scrollToPolicyTop = route.path === localePath('/policies/privacy')
  preferencesOpen.value = false
}

function onPreferencesCloseAutoFocus(event: Event) {
  if (!scrollToPolicyTop) return
  scrollToPolicyTop = false
  // Footer focus restoration would otherwise scroll the policy back down.
  event.preventDefault()
  document.getElementById('main-content')?.focus({ preventScroll: true })
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
}
</script>
