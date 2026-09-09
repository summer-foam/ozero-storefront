<template>
  <PolicyPage :content="policy" :error="Boolean(error)" :pending="pending" @retry="refresh()" />
</template>

<script setup lang="ts">
const { policy, error, pending, refresh } = await useSupportPolicy('shipping')
</script>
