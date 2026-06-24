<template>
  <!-- Base skeleton primitive: thin wrapper over Nuxt UI v4 USkeleton.
       Shape/size/rounding are controlled entirely by passed-in classes. -->
  <USkeleton :class="props.class" />
</template>

<script setup lang="ts">
// Class passthrough only — domain skeletons compose this primitive and own
// the layout/spacing so they mirror their real components 1:1.
const props = defineProps<{
  class?: string
}>()
</script>
