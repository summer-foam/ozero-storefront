 <script setup lang="ts">
import { VIP_ASSETS } from '~~/config/vip-campaign'
withDefaults(defineProps<{ size?: number }>(), { size: 50 })
</script>
<template>
  <NuxtImg class="brand-emblem" :src="VIP_ASSETS + '/ozero-oz-emblem.png'" alt="" :width="size" :height="size" draggable="false" />
</template>
qu