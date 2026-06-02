<template>
  <section class="container py-10">
    <h1 class="text-2xl font-semibold">{{ title }}</h1>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  title: string
}>()
</script>
