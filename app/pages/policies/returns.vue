<template>
  <PolicyPage :content="policy" />
</template>

<script setup lang="ts">
import { policyPages } from '~~/data/support'

const policy = policyPages.returns
const { siteUrl } = useRuntimeConfig().public
const canonicalUrl = `${String(siteUrl).replace(/\/$/, '')}/policies/returns`

useSeoMeta({
  title: policy.seo.title,
  description: policy.seo.description,
  ogTitle: policy.title,
  ogDescription: policy.seo.description,
})

useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
})
</script>
