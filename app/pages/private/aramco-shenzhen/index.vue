<script setup lang="ts">
import '~~/app/assets/css/vip-invitation.css'

definePageMeta({ layout: false, middleware: ['vip-language'] })

const route = useRoute()
const introStage = ref<'loading' | 'exiting' | 'finished'>(route.query.view === 'invitation' ? 'finished' : 'loading')
const logoActive = ref(false)
const copyActive = ref(false)
const counterActive = ref(false)
const accessConfirmed = ref(false)
const counter = ref('0')
const progress = ref(0)
const wechatShopCode = '#微信小店://OZERO奥哲/hsKfbcCv5bTIwcf'
const shopCopyState = ref<'idle' | 'copying' | 'copied' | 'failed'>('idle')

async function copyWechatShopCode() {
  shopCopyState.value = 'copying'
  try {
    await navigator.clipboard.writeText(wechatShopCode)
    shopCopyState.value = 'copied'
  } catch {
    shopCopyState.value = 'failed'
  }
}

const title = ref<HTMLElement>()
const timers: ReturnType<typeof setTimeout>[] = []
let frame = 0

const introTiming = {
  logoStart: 320,
  copyStart: 1050,
  counterReveal: 2250,
  counterStart: 2600,
  counterDuration: 520,
  accessHold: 1000,
  exitDuration: 800,
} as const

function later(callback: () => void, delay: number) {
  timers.push(setTimeout(callback, delay))
}

function finishIntro() {
  introStage.value = 'finished'
  void nextTick(() => title.value?.focus({ preventScroll: true }))
}

function exitIntro() {
  if (introStage.value !== 'loading') return
  introStage.value = 'exiting'
  later(finishIntro, introTiming.exitDuration)
}

function startCounter() {
  const startedAt = performance.now() + 80
  function update(now: number) {
    const elapsed = Math.max(0, Math.min(1, (now - startedAt) / introTiming.counterDuration))
    const eased = 1 - Math.pow(1 - elapsed, 3)
    counter.value = String(Math.min(100, Math.round(eased * 100)))
    progress.value = eased
    if (elapsed < 1) {
      frame = requestAnimationFrame(update)
    } else {
      counter.value = 'Shenzhen · 2026'
      accessConfirmed.value = true
      later(exitIntro, introTiming.accessHold)
    }
  }
  frame = requestAnimationFrame(update)
}

onMounted(() => {
  if (introStage.value === 'finished') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    counter.value = 'Shenzhen · 2026'
    progress.value = 1
    accessConfirmed.value = true
    later(finishIntro, 80)
    return
  }
  later(() => { logoActive.value = true }, introTiming.logoStart)
  later(() => { copyActive.value = true }, introTiming.copyStart)
  later(() => { counterActive.value = true }, introTiming.counterReveal)
  later(startCounter, introTiming.counterStart)
})

onBeforeUnmount(() => {
  timers.forEach(clearTimeout)
  cancelAnimationFrame(frame)
})

useSeoMeta({
  title: 'OZERO Shenzhen Edition | Aramco Shenzhen Championship',
  description: 'A private OZERO Shenzhen Edition invitation for guests of the Aramco Shenzhen Championship.',
  robots: 'noindex, nofollow, noarchive',
})
</script>

<template>
  <VipShell class="seoul-invitation" :class="{ 'is-preloading': introStage === 'loading', 'is-revealing': introStage === 'exiting' }">
    <main
      v-if="introStage !== 'finished'"
      class="intro-loader"
      :class="{
        'is-logo-active': logoActive,
        'is-copy-active': copyActive,
        'is-counter-active': counterActive,
        'is-access-confirmed': accessConfirmed,
        'is-exiting': introStage === 'exiting',
      }"
      :style="{ '--loader-progress': progress }"
      aria-label="Loading the OZERO Shenzhen Edition invitation"
    >
      <div class="intro-loader__background" />
      <div class="intro-loader__grid">
        <div class="intro-loader__logo">
          <NuxtImg class="intro-loader__logo-image" src="/logo/logo.svg" alt="" width="180" height="64" />
        </div>
        <div class="intro-loader__message">
          <div class="intro-loader__line" />
          <h1 class="intro-loader__words" lang="en"><span>Aramco Shenzhen</span><span>Championship</span></h1>
          <p class="intro-loader__date">Shenzhen · 2026</p>
        </div>
        <p class="intro-loader__count">{{ counter }}</p>
      </div>
    </main>

    <main class="seoul-page" :inert="introStage !== 'finished'" :aria-hidden="introStage !== 'finished'" aria-labelledby="seoul-title">
      <div class="seoul-page__inner">
        <div class="seoul-page__overline"><span lang="en">ARAMCO Shenzhen CHAMPIONSHIP</span><span lang="en">Shenzhen · 2026</span></div>
        <div class="seoul-page__layout">
          <div class="seoul-page__editorial">
            <p class="seoul-page__eyebrow" lang="en">OZERO × PIF GLOBAL SERIES</p>
            <h1 id="seoul-title" ref="title" tabindex="-1"><span lang="en">OZERO</span><span class="en">Shenzhen Edition</span></h1>
            <div class="seoul-page__copy">
              <p class="seoul-page__greeting en">To our guests in Shenzhen,</p>
              <p class="en">A small reminder of the time we shared at the championship. The OZERO Shenzhen Edition was created for guests who received a card in Shenzhen.</p>
              <p class="en">It will not be released to the public. We hope it brings you back to a moment we shared.</p>
              <p class="en">Thank you for being part of it.</p>
              <p class="seoul-page__signature" lang="en">OZERO</p>
            </div>
            <button class="seoul-page__cta" type="button" :disabled="shopCopyState === 'copying'" @click="copyWechatShopCode"><span class="en">{{ shopCopyState === 'copying' ? 'Copying…' : 'Copy WeChat Shop Code' }}</span><span aria-hidden="true">↗</span></button>
            <p class="seoul-page__cta-note" role="status" aria-live="polite"><span class="en">{{ shopCopyState === 'copied' ? 'Copied. Open WeChat and paste the code to visit our shop.' : shopCopyState === 'failed' ? 'Could not copy automatically. Copy the code below, then open WeChat.' : 'Copy the shop code, then open WeChat and paste it to visit our shop.' }}</span></p>
            <input v-if="shopCopyState === 'failed'" class="seoul-page__shop-code" type="text" :value="wechatShopCode" readonly aria-label="WeChat Shop code to copy">
          </div>
          <figure class="seoul-page__product">
            <div class="seoul-page__product-stage"><NuxtImg preload loading="eager" src="/campaigns/aramco-korea/glove-transparent.png" alt="OZERO Shenzhen Edition black Microfiber golf glove" width="580" height="774" sizes="280px sm:400px lg:560px" /></div>
            <figcaption><span class="en">Microfiber golf glove · Shenzhen Edition</span></figcaption>
          </figure>
        </div>
        <footer class="seoul-page__footer"><span lang="en">04 November 2026<br>Mission Hills Golf Club</span><span lang="en">© OZERO 2026</span></footer>
      </div>
    </main>
    <p class="sr-only" aria-live="polite">{{ introStage === 'finished' ? 'Your Shenzhen Edition invitation is ready.' : '' }}</p>
  </VipShell>
</template>
