<template>
  <main
    id="main-content"
    data-auth-shell
    tabindex="-1"
    class="min-h-[100dvh] bg-neutral-50 outline-none"
  >
    <div class="grid min-h-[100dvh] lg:grid-cols-[minmax(0,0.95fr)_minmax(460px,1fr)]">
      <section class="relative isolate hidden overflow-hidden bg-neutral-950 lg:block">
        <NuxtImg
          v-if="imageSrc"
          :src="imageSrc"
          alt=""
          aria-hidden="true"
          class="absolute inset-0 h-full w-full object-cover"
          sizes="sm:100vw lg:50vw"
        />
        <div class="absolute inset-0 bg-gradient-to-br from-neutral-950/95 via-neutral-950/72 to-neutral-900/28" />
        <div class="relative flex h-full flex-col justify-end p-6 text-white sm:p-8 lg:p-12">
          <UButton
            icon="i-lucide-arrow-left"
            color="neutral"
            variant="ghost"
            size="sm"
            :aria-label="$t('copy.goBack_rcg61q')"
            class="mb-auto -ml-2 w-fit origin-left scale-110 bg-white text-neutral-900 hover:bg-white/90"
            @click="goBack"
          >
            {{ $t('common.actions.back') }}
          </UButton>
          <Transition name="auth-hero" mode="out-in">
            <div :key="pageKey" data-auth-hero>
              <p class="text-xs font-medium uppercase tracking-[0.18em] text-white/58">{{ eyebrow }}</p>
              <h1 class="mt-3 max-w-xl text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
                {{ title }}
              </h1>
              <p class="mt-4 max-w-md text-sm leading-6 text-white/72 sm:text-base">
                {{ description }}
              </p>
            </div>
          </Transition>
        </div>
      </section>

      <section class="flex min-h-[100dvh] items-center bg-white px-5 py-10 sm:px-8 lg:px-12">
        <div class="mx-auto w-full max-w-md">
          <UButton
            data-auth-mobile-back
            icon="i-lucide-arrow-left"
            color="neutral"
            variant="ghost"
            size="sm"
            :aria-label="$t('copy.goBack_rcg61q')"
            class="mb-6 -ml-2 min-h-11 text-neutral-900 lg:hidden"
            @click="goBack"
          >
            {{ $t('common.actions.back') }}
          </UButton>
          <Transition name="auth-form" mode="out-in">
            <div :key="pageKey" data-auth-form>
              <slot />
            </div>
          </Transition>
        </div>
      </section>
    </div>
  </main>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  eyebrow: string
  title: string
  description: string
  pageKey: string
  imageSrc?: string
}>(), {
  imageSrc: '/generated/about-hero-winter-gloves.png',
})

const router = useRouter()
const localePath = useLocalePath()

function goBack() {
  router.push(localePath('/'))
}
</script>

<style scoped>
.auth-hero-enter-active,
.auth-form-enter-active {
  will-change: transform, opacity, filter;
  transition:
    transform 360ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 320ms ease-out,
    filter 360ms cubic-bezier(0.22, 1, 0.36, 1);
}

.auth-hero-leave-active,
.auth-form-leave-active {
  will-change: transform, opacity, filter;
  transition:
    transform 180ms cubic-bezier(0.7, 0, 0.84, 0),
    opacity 160ms ease-in,
    filter 180ms cubic-bezier(0.7, 0, 0.84, 0);
}

.auth-hero-enter-from {
  opacity: 0;
  filter: blur(3px);
  transform: translateY(8px);
}

.auth-hero-leave-to {
  opacity: 0;
  filter: blur(2px);
  transform: translateY(-5px);
}

.auth-form-enter-from {
  opacity: 0;
  filter: blur(4px);
  transform: translateY(12px);
}

.auth-form-leave-to {
  opacity: 0;
  filter: blur(3px);
  transform: translateY(-7px);
}

@media (prefers-reduced-motion: reduce) {
  .auth-hero-enter-active,
  .auth-hero-leave-active,
  .auth-form-enter-active,
  .auth-form-leave-active {
    transition-duration: 1ms;
  }

  .auth-hero-enter-from,
  .auth-hero-leave-to,
  .auth-form-enter-from,
  .auth-form-leave-to {
    filter: none;
    transform: none;
  }
}
</style>
