<script setup lang="ts">
import '~~/app/assets/css/vip.css'
defineProps<{ cover?: boolean, showBag?: boolean }>()
const { language, copy, setLanguage, cart } = useVipCampaign()
</script>
<template>
  <div class="vip-experience" :data-language="language">
    <header class="topbar" :class="{ open: !cover }">
      <NuxtImg class="brand" src="/logo/logo.svg" alt="OZERO" width="97" height="35" />
      <span class="topbar-center" lang="en">PRIVATE GUEST EXPERIENCE</span>
      <div class="vip-header-tools">
        <button v-if="showBag" type="button" class="vip-bag" @click="cart.open()">
          {{ copy.bag }}<span class="vip-bag-count">({{ cart.count }})</span>
        </button>
        <nav class="languages" aria-label="Language / 언어">
          <button type="button" lang="ko" :aria-pressed="language === 'ko'" :disabled="cart.checkoutPending || cart.itemActionPending" @click="setLanguage('ko')">한국어</button>
          <span class="sep" aria-hidden="true" />
          <button type="button" lang="en" :aria-pressed="language === 'en'" :disabled="cart.checkoutPending || cart.itemActionPending" @click="setLanguage('en')">EN</button>
        </nav>
      </div>
    </header>
    <slot />
    <LazyCartDrawer v-if="cart.isOpen" />
  </div>
</template>
