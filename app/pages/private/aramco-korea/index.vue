<script setup lang="ts">
import '~~/app/assets/css/vip-invitation.css'

definePageMeta({ layout: false, middleware: ['vip-language'] })

const { boutiquePath } = useVipCampaign()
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
  title: 'OZERO Shenzhen 限定款 | Aramco Shenzhen 锦标赛',
  description: '为 Aramco Shenzhen 锦标赛贵宾准备的 OZERO Shenzhen 限定款专属邀请。',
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
      aria-label="正在加载 OZERO Shenzhen 限定款邀请函"
    >
      <div class="intro-loader__background" />
      <div class="intro-loader__grid">
        <div class="intro-loader__logo">
          <NuxtImg class="intro-loader__logo-image" src="/logo/logo.svg" alt="" width="180" height="64" />
        </div>
        <div class="intro-loader__message">
          <div class="intro-loader__line" />
          <h1 class="intro-loader__words"><span>Aramco Shenzhen</span><span>锦标赛</span></h1>
          <p class="intro-loader__date">Shenzhen · 2026</p>
        </div>
        <p class="intro-loader__count">{{ counter }}</p>
      </div>
    </main>

    <main class="seoul-page" :inert="introStage !== 'finished'" :aria-hidden="introStage !== 'finished'" aria-labelledby="seoul-title">
      <div class="seoul-page__inner">
        <div class="seoul-page__overline"><span>ARAMCO Shenzhen 锦标赛</span><span lang="en">Shenzhen · 2026</span></div>
        <div class="seoul-page__layout">
          <div class="seoul-page__editorial">
            <p class="seoul-page__eyebrow">OZERO × PIF 全球系列赛</p>
            <h1 id="seoul-title" ref="title" tabindex="-1"><span lang="en">OZERO</span><span class="en">Shenzhen 限定款</span></h1>
            <div class="seoul-page__copy">
              <p class="seoul-page__greeting en">致相聚于 Shenzhen 的贵宾：</p>
              <p class="en">以一份小小的纪念，珍藏我们在锦标赛共度的时光。OZERO Shenzhen 限定款，专为在 Shenzhen 现场收到邀请卡的贵宾而打造。</p>
              <p class="en">此款不对公众发售。愿它唤起我们共同经历的美好瞬间。</p>
              <p class="en">感谢您的参与，让这段回忆更加珍贵。</p>
              <p class="seoul-page__signature" lang="en">OZERO</p>
            </div>
            <NuxtLink class="seoul-page__cta" :to="boutiquePath"><span class="en">探索 Shenzhen 限定款</span><span aria-hidden="true">↗</span></NuxtLink>
            <p class="seoul-page__cta-note"><span class="en">前往下一页，查看商品详情、尺码及价格。</span></p>
          </div>
          <figure class="seoul-page__product">
            <div class="seoul-page__product-stage"><NuxtImg preload loading="eager" src="/campaigns/aramco-korea/glove-transparent.png" alt="OZERO Shenzhen 限定款黑色超细纤维高尔夫手套" width="580" height="774" sizes="280px sm:400px lg:560px" /></div>
            <figcaption><span class="en">超细纤维高尔夫手套 · Shenzhen 限定款</span></figcaption>
          </figure>
        </div>
        <footer class="seoul-page__footer"><span>2026 年 10 月 7 日至 11 日<br>新 Shenzhen 乡村俱乐部</span><span lang="en">© OZERO 2026</span></footer>
      </div>
    </main>
    <p class="sr-only" aria-live="polite">{{ introStage === 'finished' ? '您的 Shenzhen 限定款邀请函已开启。' : '' }}</p>
  </VipShell>
</template>
