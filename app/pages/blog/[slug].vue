<template>
  <article class="container py-10">
    <h1 class="text-2xl font-semibold">{{ route.params.slug }}</h1>
  </article>
</template>

<script setup lang="ts">
const route = useRoute()
</script>
