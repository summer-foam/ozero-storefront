<template>
  <PolicyPage :content="policy" />
</template>

<script setup lang="ts">
import { policyPages } from '~~/data/support'

const policy = policyPages.cookies
const { siteUrl } = useRuntimeConfig().public
const canonicalUrl = `${String(siteUrl).replace(/\/$/, '')}/policies/cookies`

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
