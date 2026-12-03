<template>
  <div class="blog-prose"><BlogBodyNode v-for="(node, index) in nodes" :key="index" :node="node" /></div>
</template>
<script setup lang="ts">
import type { BlogNode } from '~~/types/blog'
defineProps<{ nodes: BlogNode[] }>()
</script>
<style scoped>
.blog-prose { min-width: 0; max-width: 100%; font-size: 1.0625rem; line-height: 1.8; overflow-wrap: anywhere; }
.blog-prose > :first-child { margin-top: 0; }
.blog-prose > :last-child { margin-bottom: 0; }
.blog-prose :deep(p), .blog-prose :deep(ul), .blog-prose :deep(ol), .blog-prose :deep(figure) { margin: 1.5rem 0; }
.blog-prose :deep(h2), .blog-prose :deep(h3), .blog-prose :deep(h4) { font-weight: 600; line-height: 1.3; margin: 2.5rem 0 1rem; scroll-margin-top: 10rem; }
.blog-prose :deep(h2) { font-size: 1.75rem; }
.blog-prose :deep(h3) { font-size: 1.4rem; }
.blog-prose :deep(a) { text-decoration: underline; text-underline-offset: 4px; }
.blog-prose :deep(ul) { list-style: disc; padding-left: 1.5rem; }
.blog-prose :deep(ol) { list-style: decimal; padding-left: 1.5rem; }
.blog-prose :deep(img) { width: 100%; height: auto; margin: 2rem 0; }
.blog-prose :deep(blockquote) { padding: 1.5rem; background: #f5f5f5; }
.blog-prose :deep(table) { display: block; overflow-x: auto; max-width: 100%; border-collapse: collapse; }
.blog-prose :deep(td), .blog-prose :deep(th) { padding: .75rem; border: 1px solid #d4d4d4; min-width: 8rem; }
.blog-prose :deep(figcaption) { font-size: .875rem; }
@media (min-width: 768px) {
  .blog-prose { font-size: 1.125rem; }
}
</style>
