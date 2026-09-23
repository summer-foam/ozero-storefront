<script setup lang="ts">
definePageMeta({ layout: false, middleware: ['vip-language'] })
const { copy, boutiquePath } = useVipCampaign()
const route = useRoute()
const phase = ref<'closed' | 'opening' | 'open'>(route.query.view === 'invitation' ? 'open' : 'closed')
const letterTitle = ref<HTMLElement>()
const sealRef = ref<{ focus: () => void }>()
let timer: ReturnType<typeof setTimeout> | undefined
async function finishOpening() {
  if (phase.value !== 'opening') return
  clearTimeout(timer)
  phase.value = 'open'
  await nextTick()
  letterTitle.value?.focus({ preventScroll: true })
  window.scrollTo({ top: 0, behavior: 'instant' })
}
function onCoverTransitionEnd(event: TransitionEvent) {
  if (event.propertyName === 'transform') void finishOpening()
}
function openInvitation() {
  if (phase.value !== 'closed') return
  window.scrollTo({ top: 0, behavior: 'instant' })
  phase.value = 'opening'
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    void nextTick(finishOpening)
    return
  }
  // Normal completion comes from the panel, with a fallback for cancelled/disabled transitions.
  timer = setTimeout(finishOpening, 1200)
}
async function replay() {
  clearTimeout(timer)
  phase.value = 'closed'
  await nextTick()
  window.scrollTo({ top: 0, behavior: 'instant' })
  sealRef.value?.focus()
}
onBeforeUnmount(() => clearTimeout(timer))
useSeoMeta({ title: () => copy.value.open, description: 'OZERO private invitation for Aramco Korea Championship guests.', robots: 'noindex, nofollow, noarchive' })
</script>
<template>
  <VipShell class="invitation-page" :cover="phase === 'closed'" :class="{ 'invitation-closed': phase === 'closed' }">
  <section v-if="phase !== 'open'" id="gate" class="gate" :class="{ opening: phase === 'opening' }" :inert="phase === 'opening'" aria-labelledby="gate-title">
    <div class="cover-panel left" aria-hidden="true" @transitionend.self="onCoverTransitionEnd"/><div class="cover-panel right" aria-hidden="true"/>
    <div class="gate-content">
      <p class="gate-kicker eyebrow" lang="en">OZERO · BY PRIVATE INVITATION</p>
      <h1 id="gate-title" class="serif"><span class="en">Some things<br>are <em>just for you.</em></span><span class="ko">오직 당신께만<br>전하는 초대.</span></h1>
      <p class="gate-subtitle"><span class="en">A personal invitation awaits within.</span><span class="ko">당신을 위해 준비한 특별한 초대가 기다립니다.</span></p>
      <div class="seal-wrap">
        <VipSeal ref="sealRef" :label="copy.open" :disabled="phase !== 'closed'" @open="openInvitation" />
      </div>
      <p id="gesture-hint" class="gesture-hint"><span class="en">Tap the seal to enter.</span><span class="ko">인장을 터치해 초대장을 여세요.</span></p>
      <button id="direct-open" class="direct-open" type="button" @click="openInvitation"><span><span class="en">Open your invitation</span><span class="ko">초대장 열기</span></span><span class="arrow" aria-hidden="true">↗</span></button>
    </div>
    <div class="gate-foot"><span lang="en">ARAMCO KOREA<br>CHAMPIONSHIP 2026</span><span class="right-note" lang="en">08 — 11 OCTOBER<br>NEW KOREA COUNTRY CLUB</span></div>
  </section>
  <!-- Keep the hidden letter mounted so its initial styles and product image are ready before opening. -->
  <main id="letter" class="letter" :class="{ visible: phase !== 'closed' }" :inert="phase !== 'open'" :aria-hidden="phase !== 'open'" aria-labelledby="letter-title">
    <div class="stationery-head">
      <p class="letter-event" lang="en"><span>ARAMCO KOREA</span><span>CHAMPIONSHIP · 2026</span></p>
      <div class="paper-seal" aria-hidden="true"><VipEmblem /></div>
      <p class="invitation-mark" lang="en">VVIP INVITATION<span>PERSONALLY RESERVED</span></p>
    </div>
    <h1 id="letter-title" ref="letterTitle" class="serif" tabindex="-1"><span class="en">An invitation,<br><span class="title-secondary">reserved for <em>you.</em></span></span><span class="ko">오직 당신을 위한,<br><span class="title-secondary">특별한 초대.</span></span></h1>
    <div class="letter-body">
      <div class="message">
        <p class="salutation"><span class="en">To our distinguished guest,</span><span class="ko">소중한 귀빈 여러분께,</span></p>
        <p class="body-copy"><span class="en">As our invited guest at the Aramco Korea Championship, you are warmly invited to purchase this exclusive OZERO selection.<br> A privilege reserved for the occasion, and for you.</span><span class="ko">아람코 코리아 챔피언십에 함께해 주신 귀빈께<br> OZERO 한정 상품을 구매하실 수 있는<br> 특별한 기회를 드립니다.</span></p>
        <p class="signoff"><span class="en">With warm regards,</span><span class="ko">감사의 마음을 담아,</span><strong lang="en">OZERO</strong></p>
    <NuxtLink id="purchase" class="purchase" :to="boutiquePath"><span class="en">Enter your private boutique</span><span class="ko">전용 구매 페이지로 이동</span><svg viewBox="0 0 24 20" aria-hidden="true"><path d="M2 10h19m-6-6 6 6-6 6"/></svg></NuxtLink>
    <p class="purchase-note"><span class="en">Exclusive purchase access for invited guests.</span><span class="ko">초대받은 귀빈만을 위한 특별 구매 기회.</span></p>
      </div>
      <figure class="selection"><NuxtImg id="glove" preload loading="eager" src="/campaigns/aramco-korea/glove-transparent.png" alt="OZERO black golf glove"  width="488" height="652" sizes="166px md:244px" /><figcaption><span class="en">OZERO Golf Glove · Black</span><span class="ko">OZERO 골프 장갑 · 블랙</span><span class="sub" lang="en">THE PRIVATE SELECTION</span></figcaption></figure>
    </div>
    <footer class="letter-foot"><span lang="en">08 — 11 OCTOBER 2026<br>NEW KOREA COUNTRY CLUB</span><span lang="en">© OZERO 2026</span><button id="replay" class="replay" type="button" @click="replay"><span class="en">Revisit your invitation ↗</span><span class="ko">초대장 다시 보기 ↗</span></button></footer>
  </main>
    <p class="sr-only" aria-live="polite">{{ phase === 'open' ? copy.opened : '' }}</p>
  </VipShell>
</template>
