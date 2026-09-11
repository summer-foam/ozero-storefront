<template>
  <NuxtPage v-if="route.params.orderNumber" />
  <CustomerAccountPage v-else section="orders" />
</template>
<script setup lang="ts">
const route = useRoute()
</script>
