<script setup lang="ts">
import '~~/app/assets/css/vip.css'
defineProps<{ cover?: boolean, showBag?: boolean }>()
const { copy, cart } = useVipCampaign()
</script>
<template>
  <div class="vip-experience" lang="en" data-language="en">
    <header class="topbar" :class="{ open: !cover }">
      <NuxtImg class="brand" src="/logo/logo.svg" alt="OZERO" width="97" height="35" />
      <span class="topbar-center" lang="en">PRIVATE GUEST EXPERIENCE</span>
      <div class="vip-header-tools">
        <button v-if="showBag" type="button" class="vip-bag" @click="cart.open()">
          {{ copy.bag }}<span class="vip-bag-count">({{ cart.count }})</span>
        </button>
      </div>
    </header>
    <slot />
    <LazyCartDrawer v-if="cart.isOpen" />
  </div>
</template>
