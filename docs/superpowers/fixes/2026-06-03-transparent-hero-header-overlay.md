# 修复：Hero 页面透明顶栏在页面最顶端不显示

**日期：** 2026-06-03
**相关文件：** `components/layout/AppHeader.vue`、`app/layouts/default.vue`、`app/pages/index.vue`
**关联文档：** [scroll-aware-header 设计](../specs/2026-06-03-scroll-aware-header-design.md)、[实现计划](../plans/2026-06-03-scroll-aware-header.md)

## 现象

顶栏带有 `sticky top-0 z-50 border-b transition-colors duration-300` 和 `bg-transparent border-transparent`，但在网页**最顶端时透明背景没有生效**——看不到 hero 大图透出来，白色 logo 也"消失"了。

## 根因

有两个叠加问题。

### 1. `sticky` 会占据布局空间

`app/layouts/default.vue` 的结构：

```
<div class="bg-white">
  <AppHeader />          ← sticky，但仍在正常文档流中占据 56px 一行
  <main><slot /></main>  ← HeroSection 从顶栏"下方"开始，而不是"后方"
</div>
```

与 `fixed` / `absolute` 不同，`sticky` 元素**会在文档流中保留自己的位置**。因此 hero 被往下推了 56px，永远不会位于顶栏的*后方*。顶栏变透明后，透出来的是外层 `bg-white` 白底（而不是深色 hero 图），白色 `logo-w.svg` 落在白底上也就看不见了——看起来就像"透明没生效"。

### 2. hero 标记是仅客户端的

`isHeroPage` 原先在 `onMounted`（仅客户端）里设置，SSR / 首屏渲染时始终为 `false`。任何依赖它的布局修复都会在 hydration 时发生 56px 的跳动。

## 修复

### `components/layout/AppHeader.vue`

- 在 hero 页面给顶栏加上 `-mb-14`（负的底部外边距 = 顶栏高度），让 hero 上移到顶栏**后方**，从而透过透明背景显示出来。
- 把标记来源从仅客户端的 `useState('isHeroPage')` 改为 `route.meta.heroHeader`——它在 SSR 阶段即可读取，因此透明态从首屏就正确渲染，**无闪烁、无 56px 跳动**，也不再有跨页面"污染"的单例风险。

```vue
<header
  class="sticky top-0 z-50 border-b transition-colors duration-300"
  :class="[
    isTransparent ? 'bg-transparent border-transparent' : 'bg-white border-neutral-200',
    isHeroPage ? '-mb-14' : '',
  ]"
>
```

```ts
const { y } = useWindowScroll()
const route = useRoute()
const isHeroPage = computed(() => route.meta.heroHeader === true)
const isTransparent = computed(() => isHeroPage.value && y.value < 56)
```

### `app/pages/index.vue`

把 `useHeroHeader()` 替换为：

```ts
definePageMeta({ heroHeader: true })
```

### `composables/useHeroHeader.ts`

删除。该 composable 只能在客户端工作，且是此前"所有页面误判为 hero 模式"那个 bug 的根源。

## 为什么这样可行

- `route.meta.heroHeader` 在 SSR 阶段就已知，导航切换时自动复位——其它页面无需任何额外代码即可保持默认的白色实心顶栏。
- `-mb-14` 把后续内容（整个 `main` + footer）整体上移 56px，文档总高度同时减少 56px，因此底部不会出现空隙或被裁剪。
- hero 为 `min-h-screen` 且内容底部对齐（`items-end`），顶栏浮在其顶部 56px 区域之上不会遮挡正文。

## 验证

`pnpm build:dev` 通过（项目当前的质量门禁）。

## 后续注意

视觉上确认 hero 顶部区域没有元素被压到顶栏下方而被裁剪。
