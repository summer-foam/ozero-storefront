<template><div /></template>
<script setup lang="ts">
const localePath = useLocalePath()
await navigateTo(localePath('/account/orders'), { replace: true })
</script>
