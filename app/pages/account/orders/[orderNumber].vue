<template>
  <CustomerAccountPage section="order" :order-id="String(route.params.orderNumber || '')" />
</template>
<script setup lang="ts">
const route = useRoute()
</script>
