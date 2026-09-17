<script setup lang="ts">
import type { ProductDetail } from '~~/types/product'
defineProps<{ product: ProductDetail }>()
</script>

<template>
  <div class="product-information mt-8 border-t border-neutral-200">
    <details v-if="product.descriptionHtml || product.description" open>
      <summary>{{ $t('commerce.pdp.description') }}<span aria-hidden="true" /></summary>
      <!-- HTML is sanitized at the Shopify adapter boundary. -->
      <!-- eslint-disable-next-line vue/no-v-html -- Product adapter sanitizes with sanitize-html; markets-content.test verifies script removal. -->
      <div v-if="product.descriptionHtml" class="product-information__body" v-html="product.descriptionHtml" />
      <p v-else class="product-information__body">{{ product.description }}</p>
    </details>
    <details v-for="group in product.specGroups" :key="group.title">
      <summary>{{ group.title }}<span aria-hidden="true" /></summary>
      <dl class="product-information__body space-y-3">
        <div v-for="item in group.items" :key="item.label"><dt class="font-medium">{{ item.label }}</dt><dd>{{ item.value }}</dd></div>
      </dl>
    </details>
    <details v-if="product.features?.length">
      <summary>{{ $t('commerce.product.features') }}<span aria-hidden="true" /></summary>
      <ul class="product-information__body space-y-4">
        <li v-for="feature in product.features" :key="feature.title" class="flex gap-3">
          <UIcon :name="feature.icon || 'i-lucide-check'" class="mt-1 size-4 shrink-0" />
          <div><p class="font-medium">{{ feature.title }}</p><p v-if="feature.description">{{ feature.description }}</p></div>
        </li>
      </ul>
    </details>
  </div>
</template>

<style scoped>
details { border-bottom: 1px solid #ddd; }
summary { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 20px 0; cursor: pointer; font-size: 14px; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary span { width: 12px; height: 12px; position: relative; flex-shrink: 0; }
summary span::before, summary span::after { content: ''; background: currentColor; position: absolute; }
summary span::before { width: 12px; height: 1px; top: 6px; }
summary span::after { height: 12px; width: 1px; left: 6px; }
details[open] summary span::after { display: none; }
.product-information__body { font-size: 14px; line-height: 1.75; padding-bottom: 24px; color: #555; overflow-wrap: anywhere; }
.product-information__body :deep(p + p) { margin-top: 12px; }
.product-information__body :deep(ul) { list-style: disc; padding-left: 20px; }
.product-information__body :deep(img) { max-width: 100%; height: auto; }
</style>
