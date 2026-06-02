<template>
  <section class="container py-10">
    <h1 class="text-2xl font-semibold">{{ route.params.slug }}</h1>
    <p class="mt-3 text-neutral-600">Product detail content will be connected through the product adapter.</p>
  </section>
</template>

<script setup lang="ts">
const route = useRoute()
</script>
