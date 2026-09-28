<script setup lang="ts">
import '~~/app/assets/css/vip-invitation.css'

definePageMeta({ layout: false, middleware: ['vip-language'] })

const { boutiquePath, language } = useVipCampaign()
const route = useRoute()
const introStage = ref<'loading' | 'exiting' | 'finished'>(route.query.view === 'invitation' ? 'finished' : 'loading')
const logoActive = ref(false)
const copyActive = ref(false)
const counterActive = ref(false)
const accessConfirmed = ref(false)
const counter = ref('0')
const progress = ref(0)
const title = ref<HTMLElement>()
const timers: ReturnType<typeof setTimeout>[] = []
let frame = 0

const introTiming = {
  logoStart: 320,
  copyStart: 850,
  counterReveal: 1550,
  counterStart: 1900,
  counterDuration: 520,
  accessHold: 500,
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
      counter.value = 'Seoul · 2026'
      accessConfirmed.value = true
      later(exitIntro, introTiming.accessHold)
    }
  }
  frame = requestAnimationFrame(update)
}

onMounted(() => {
  if (introStage.value === 'finished') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    counter.value = 'Seoul · 2026'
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
  title: 'OZERO Seoul Edition | Aramco Korea Championship',
  description: 'A private OZERO Seoul Edition invitation for guests of the Aramco Korea Championship.',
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
      aria-label="Loading the OZERO Seoul Edition invitation"
    >
      <div class="intro-loader__background" />
      <div class="intro-loader__grid">
        <div class="intro-loader__logo">
          <NuxtImg class="intro-loader__logo-image" src="/logo/logo.svg" alt="" width="180" height="64" />
        </div>
        <div class="intro-loader__message">
          <div class="intro-loader__line" />
          <h1 class="intro-loader__words" lang="en"><span>Aramco Korea</span><span>Championship</span></h1>
          <p class="intro-loader__date">Seoul · 2026</p>
        </div>
        <p class="intro-loader__count">{{ counter }}</p>
      </div>
    </main>

    <main class="seoul-page" :inert="introStage !== 'finished'" :aria-hidden="introStage !== 'finished'" aria-labelledby="seoul-title">
      <div class="seoul-page__inner">
        <div class="seoul-page__overline"><span lang="en">ARAMCO KOREA CHAMPIONSHIP</span><span lang="en">SEOUL · 2026</span></div>
        <div class="seoul-page__layout">
          <div class="seoul-page__editorial">
            <p class="seoul-page__eyebrow" lang="en">OZERO × PIF GLOBAL SERIES</p>
            <h1 id="seoul-title" ref="title" tabindex="-1"><span lang="en">OZERO</span><span class="en">Seoul Edition</span><span class="ko">서울 에디션</span></h1>
            <div class="seoul-page__copy">
              <p class="seoul-page__greeting en">To our guests in Seoul,</p>
              <p class="seoul-page__greeting ko">서울에서 함께한 여러분께,</p>
              <p class="en">A small reminder of the time we shared at the championship. The OZERO Seoul Edition was created for guests who received a card in Seoul.</p>
              <p class="ko">대회에서 함께한 시간을 오래 간직할 수 있도록 준비했습니다. OZERO 서울 에디션은 현장에서 카드를 받으신 분들을 위해 만들어졌습니다.</p>
              <p class="en">It will not be released to the public. We hope it brings you back to a moment we shared.</p>
              <p class="ko">일반에 공개되지 않습니다. 함께 나눈 순간을 다시 떠올리게 해주길 바랍니다.</p>
              <p class="en">Thank you for being part of it.</p>
              <p class="ko">함께해 주셔서 감사합니다.</p>
              <p class="seoul-page__signature" lang="en">OZERO</p>
            </div>
            <NuxtLink class="seoul-page__cta" :to="boutiquePath"><span class="en">Explore the Seoul Edition</span><span class="ko">서울 에디션 보기</span><span aria-hidden="true">↗</span></NuxtLink>
            <p class="seoul-page__cta-note"><span class="en">Product details, sizes and price on the next page.</span><span class="ko">다음 페이지에서 상품 정보, 사이즈와 가격을 확인하실 수 있습니다.</span></p>
          </div>
          <figure class="seoul-page__product">
            <div class="seoul-page__product-stage"><NuxtImg preload loading="eager" src="/campaigns/aramco-korea/glove-transparent.png" :alt="language === 'ko' ? 'OZERO 서울 에디션 블랙 Cabretta Leather 골프 장갑' : 'OZERO Seoul Edition black Cabretta Leather golf glove'" width="580" height="774" sizes="280px sm:400px lg:560px" /></div>
            <figcaption><span class="en">Cabretta Leather golf glove · Seoul Edition</span><span class="ko">Cabretta Leather 골프 장갑 · 서울 에디션</span></figcaption>
          </figure>
        </div>
        <footer class="seoul-page__footer"><span lang="en">07 — 11 OCTOBER 2026<br>NEW KOREA COUNTRY CLUB</span><span lang="en">© OZERO 2026</span></footer>
      </div>
    </main>
    <p class="sr-only" aria-live="polite">{{ introStage === 'finished' ? (language === 'ko' ? '서울 에디션 초대장이 열렸습니다.' : 'Your Seoul Edition invitation is ready.') : '' }}</p>
  </VipShell>
</template>
