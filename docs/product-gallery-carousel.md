# PDP 商品图册轮播（ProductGallery）

商品详情页（PDP）左侧的商品图展示区，组件位于 `components/product/ProductGallery.vue`，在 `app/pages/product/[slug].vue` 中使用：

```vue
<ProductGallery :images="product.images" :alt="product.title" />
```

## Props

| Prop | 类型 | 说明 |
|---|---|---|
| `images` | `string[]` | 商品图 URL 列表，来自 `ProductDetail.images`（已由 `services/adapters` 归一化，组件不直接访问后端字段） |
| `alt` | `string` | 图片 alt 基础文案，渲染为 `${alt} — ${index + 1}` |

Props 保持稳定，页面无需改动即可复用。

## 行为与实现

基于 `@nuxt/ui` 的 `UCarousel`（Embla 内核）实现，每张图一个 slide：

- **导航**：`arrows` 左右箭头（半透明白底圆形按钮，贴在图片左右内侧）。多图时显示并开启 `loop` 循环；只有一张图时自动隐藏箭头。移动端保留 Embla 默认的触摸滑动手势。
- **尺寸（上限 + 保持比例）**：外层容器 `max-w-[660px]`，slide 使用 `aspect-[22/27]`（即 **660 : 810**）。
  - 桌面端最大 **660 × 810px**。
  - 移动端撑满列宽，高度按 22:27 比例自动计算，不溢出。
- **图片**：`<NuxtImg>` + `object-cover`，`sizes="(min-width: 768px) 660px, 100vw"`。首图 `eager` 加载并 `preload`（优化 LCP），其余 `lazy`。
- **空状态**：`images` 为空时渲染相同 22:27 比例的灰色占位块，避免布局跳动。

## 设计取舍

- 不带缩略图条、不带圆点指示器，仅用箭头 + 滑动（按需求确认）。
- 移除了旧版的 `hover:scale` 放大效果，由轮播交互取代。
- 仅改动该组件，PDP 页面与数据分层（composable / api / adapter / types）均不受影响。
