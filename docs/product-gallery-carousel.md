# PDP 商品图册轮播（ProductGallery）

商品详情页（PDP）左侧的商品图展示区，组件位于 `components/product/ProductGallery.vue`，在 `app/pages/product/[slug].vue` 中使用：

```vue
<ProductGallery :images="galleryImages" :alt="product.title" />
```

## Props

| Prop | 类型 | 说明 |
|---|---|---|
| `images` | `string[]` | 商品图 URL 列表，来自 `ProductDetail.images`（已由 `services/adapters` 归一化，组件不直接访问后端字段） |
| `alt` | `string` | 图片 alt 基础文案，渲染为 `${alt} — ${index + 1}` |

页面从稳定的 `ProductDetail.images` 构造 `galleryImages`。选中带图片的变体时，该图片会排到第一张；图册重置到首图，避免指示器停在旧位置。组件仍只接收 `string[]`，不读取后端字段。

## 行为与实现

基于 `@nuxt/ui` 的 `UCarousel`（Embla 内核）+ `UModal` 实现，整合 **多图、缩略图、圆点、缩放灯箱、移动端轮播** 五项能力，每张图一个 slide：

### 主轮播

- **导航**：`arrows` 左右箭头（半透明白底圆形按钮，贴在图片左右内侧），仅桌面端显示（`ui.prev/next` 加 `max-md:hidden`）；移动端隐藏箭头，仅保留 Embla 触摸滑动手势。多图时开启 `loop` 循环；只有一张图时自动隐藏箭头。
- **尺寸（上限 + 保持比例）**：外层容器 `max-w-[660px]`，slide 使用 `aspect-[22/27]`（即 **660 : 810**）。
  - 桌面端最大 **660 × 810px**。
  - 移动端撑满列宽，高度按 22:27 比例自动计算，不溢出。
- **页面布局**：PDP 主区回到最大 1430px 的容器，桌面采用 `1.5fr / 1fr` 两栏与 48px 间距；手机端图片与购买区留 16px 页面边距。主图不再被拆成双列 4:5 网格。
- **图片**：`<NuxtImg>` + `object-contain`，按原始比例完整显示商品图片，不裁切边缘；不同比例图片周围会出现背景留白。`sizes="100vw md:660px"` 使用 Nuxt Image 的 breakpoint 语法：移动端使用容器全宽，`md` 起最大 660px；不能传入 CSS media-query 字符串，否则图片会被错误地生成成 `w_2` 的代理地址并放大成纯色。首图 `eager` 加载并 `preload`（优化 LCP），其余 `lazy`。
- **空状态**：`images` 为空时渲染相同 22:27 比例的灰色占位块，避免布局跳动。

### 缩略图（桌面）/ 圆点（移动）

- 桌面端（`md:flex`）：主图下方一排缩略图，点击通过 `emblaApi.scrollTo(i)` 切换主图；当前图加 `ring-2 ring-neutral-900` 高亮，其余降低不透明度。
- 缩略图同样使用 `object-contain`，在原有 22:27 区域内完整展示图片，与主图和全屏预览保持一致。
- 移动端（`md:hidden`）：缩略图替换为一排圆点指示器，避免小屏拥挤。
- **双向同步**：滑动 / 箭头切换主图时，监听 `UCarousel` 的 `@select` 更新 `selectedIndex`，缩略图与圆点的高亮随之联动。
- 多图时才渲染缩略图与圆点；单图不显示。

### 缩放灯箱（桌面 + 移动）

- 点击主图通过 `UModal` 打开 **全屏（`fullscreen`）** 灯箱，深色背景（`bg-black/95`），右上角关闭按钮，支持 Esc 关闭。
- 灯箱内嵌第二个 `UCarousel`，以 `:start-index="selectedIndex"` 从当前图开始，支持箭头 + 滑动；slide 与图片均使用全高宽度配合 `object-contain`，完整展示且在图片加载前保留可计算的显示区域。图片用 `sizes="100vw md:1440px"`，为桌面端生成可用的 1440px 候选图，而不是 `w_2` 纯色代理图。
- 灯箱内切换会回写 `selectedIndex`，关闭后主轮播停在同一张图。
- **图片切换过渡**：当前选中 slide 的图片以 200ms `opacity` 淡入，上一张同时淡出；横向位移仍由 Embla 负责。用户启用 `prefers-reduced-motion` 时会移除该图片淡入淡出，保留即时切换。
- **按需挂载与过渡**：灯箱关闭时不会创建其 `UModal`、第二个轮播或全尺寸图片；用户打开后才挂载，从而避免初始 PDP 渲染时重复实例化轮播和图片。关闭后保留节点直到 Nuxt UI Modal 的 200ms `scale-out` 过渡结束，再卸载；避免 `v-if` 提前中断退出动画。
- **拖拽防误触**：Embla 在滑动结束后仍会触发一次 `click`。组件在 `pointerdown` 记录坐标，`click` 时比较位移，超过 `DRAG_THRESHOLD`（10px）视为滑动则不打开灯箱；`event.detail === 0`（键盘 Enter/Space 激活）始终放行，保证可访问性。
  > 注意：Embla 公开 API **没有** `clickAllowed()`（该方法仅存在于内部 drag handler），因此改用上述指针位移判断，避免依赖内部实现。

### 可访问性

- 主图、缩略图、圆点、关闭按钮均为原生 `<button>`，带 `aria-label`；当前项标注 `aria-current`。
- 缩略图 / 圆点可键盘聚焦与激活；主图键盘激活同样能打开灯箱。

## 设计取舍

PDP 的 **You May Also Like** 推荐区使用独立的 `ProductRecommendationCard.vue`。推荐商品图和选颜色后的替换图均采用 `object-contain`，在原有 4:5 区域内等比完整显示；规格选择与快速加购交互保留。

- 桌面缩略图横排于主图下方（而非左侧竖排），保留主图最大展示宽度。
- 缩放采用「点击 → 全屏灯箱」而非 hover 放大镜，桌面与移动端体验一致，且移动端也可缩放看大图。
- 全程复用 `@nuxt/ui`（`UCarousel` / `UModal` / `UIcon`），**未引入新依赖**。
- 2026-09-29 从提交 `9148557` 前恢复图册展示；同步调整 PDP 图册所在布局，保留现有变体图片联动。数据分层（composable / api / adapter / types）未改动。
- 2026-10-19 将主图和缩略图改为等比完整显示；修改前版本保存在本地备份分支 `backup/pdp-images-before-change-20261019`（`5d6736d`）。

## 回归测试

`test/unit/components/product/ProductGallery.test.ts` 覆盖桌面点击主图打开灯箱、主轮播与缩略图、变体图片顺序变化时回到首图、灯箱关闭后主轮播跟随选中图片、关闭状态不挂载灯箱、灯箱图片切换的淡入淡出状态、首图预加载/后续图懒加载，以及拖拽防误触与键盘打开灯箱：

```bash
pnpm test -- test/unit/components/product/ProductGallery.test.ts
```
