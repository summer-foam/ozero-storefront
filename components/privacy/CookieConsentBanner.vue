<template>
  <Teleport to="body">
    <section
      v-show="open"
      data-test="cookie-banner"
      class="cookie-banner"
      :aria-labelledby="`${bannerId}-title`"
      :aria-describedby="`${bannerId}-description`"
      :aria-busy="busy"
    >
      <div class="cookie-banner-inner">
        <div class="min-w-0 flex-1">
          <h2 :id="`${bannerId}-title`" class="text-base font-medium">{{ $t('common.cookieBanner.title') }}</h2>
          <p :id="`${bannerId}-description`" class="mt-2 text-sm leading-6 text-neutral-600">
            {{ $t('common.cookieBanner.description') }}
            <NuxtLink :to="localePath('/policies/privacy')" class="font-medium text-neutral-950 underline underline-offset-4">
              {{ $t('common.footer.privacy') }}
            </NuxtLink>
          </p>
          <p v-if="error" role="alert" class="mt-2 text-sm text-red-700">{{ error }}</p>
        </div>
        <div class="cookie-banner-actions">
          <UButton data-test="cookie-reject" type="button" color="neutral" variant="outline" :disabled="busy" class="min-h-11 justify-center" @click="emit('reject')">
            {{ $t('common.cookieBanner.reject') }}
          </UButton>
          <UButton data-test="cookie-accept" type="button" color="neutral" :disabled="busy" class="min-h-11 justify-center" @click="emit('accept')">
            {{ $t('common.cookieBanner.accept') }}
          </UButton>
          <UButton data-test="cookie-customize" type="button" color="neutral" variant="link" :disabled="busy" class="min-h-11 justify-center underline underline-offset-4" @click="emit('customize')">
            {{ $t('common.cookieBanner.customize') }}
          </UButton>
        </div>
      </div>
    </section>
  </Teleport>
</template>

<script setup lang="ts">
defineProps<{ open: boolean; busy: boolean; error?: string }>()
const emit = defineEmits<{ accept: []; reject: []; customize: [] }>()
const localePath = useLocalePath()
const bannerId = useId()
</script>

<style scoped>
.cookie-banner {
  position: fixed;
  inset: auto 0 0;
  z-index: 45;
  max-height: 70dvh;
  overflow-y: auto;
  border-top: 1px solid #d4d4d4;
  background: #fff;
  color: #171717;
  box-shadow: 0 -4px 24px rgb(0 0 0 / 8%);
  padding: 24px max(24px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left));
}
.cookie-banner-inner { display: flex; align-items: center; gap: 32px; max-width: 1200px; margin-inline: auto; }
.cookie-banner-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; flex: 0 0 380px; }
.cookie-banner-actions > :last-child { grid-column: 1 / -1; }
@media (max-width: 900px) {
  .cookie-banner { padding: 20px max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left)); }
  .cookie-banner-inner { flex-direction: column; align-items: stretch; gap: 16px; }
  .cookie-banner-actions { flex-basis: auto; }
}
</style>
