<template>
  <section class="container py-10">
    <h1 class="text-2xl font-semibold">{{ route.params.slug }}</h1>
    <ProductGridSection class="mt-8" />
  </section>
</template>

<script setup lang="ts">
const route = useRoute()
</script>
