<template>
  <section class="container py-10">
    <h1 class="text-2xl font-semibold">Search: {{ route.params.keyword }}</h1>
  </section>
</template>

<script setup lang="ts">
const route = useRoute()
</script>
