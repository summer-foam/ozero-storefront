<template><div /></template>
<script setup lang="ts">
definePageMeta({ layout: 'auth' })
const localePath = useLocalePath()
const route = useRoute()
await navigateTo(localePath({ path: '/login', query: route.query }), { replace: true })
</script>
