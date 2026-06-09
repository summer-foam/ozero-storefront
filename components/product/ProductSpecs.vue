<template>
  <div v-if="groups.length">
    <UAccordion :items="accordionItems">
      <template #body="{ item }">
        <dl class="divide-y divide-neutral-200">
          <div v-for="(spec, specIndex) in item.specs" :key="specIndex" class="flex justify-between py-2 text-sm">
            <dt class="text-neutral-500">{{ spec.label }}</dt>
            <dd class="text-right text-neutral-900">{{ spec.value }}</dd>
          </div>
        </dl>
      </template>
    </UAccordion>
  </div>
</template>

<script setup lang="ts">
import type { ProductSpecGroup } from '~~/types/product'

const props = defineProps<{ groups: ProductSpecGroup[] }>()

const accordionItems = computed(() =>
  props.groups.map(group => ({ label: group.title, specs: group.items }))
)
</script>
