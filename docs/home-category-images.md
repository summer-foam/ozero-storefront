# 首页分类产品配图

2026-09-08 为首页 Shop by Category 生成四张统一棚拍风格的品类产品图。使用内置 image_gen 工具；图片是 AI 生成的品类示意图，不对应特定 SKU。

## 接入与维护

- `config/home-category-images.ts` 按稳定的 collection handle 配图，仅影响首页。
- 所有分类优先使用后台 image；后台缺图时，`winter-gloves`、`sport`、`work`、`accessories` 使用本地生成图片，其他分类显示原有渐变。
- 分类名称、排序、数量和链接仍来自原有数据链路。2026-09-08 已将四张图上传至 OZERO Shopify 并设置为对应 Collection 图片。
- 更换图片时直接在 Shopify Collection 后台替换图片；上述映射仅维护缺图备用素材。
- `CategoryTiles.vue` 保留移动端两列、桌面四列和 3:4 卡片，使用 NuxtImg WebP 响应式输出、懒加载及明确尺寸。底部遮罩集中在文字区域，避免压暗产品。

## 首页商品图显示

Best Sellers 的 `BestSellerCard.vue` 与 New Arrivals 的 `NewArrivalCard.vue` 使用 `object-contain`，按原始比例将整张商品图缩放到卡片内。原有 3:4、4:5 图片容器比例保留，不同比例的图片周围会显示容器背景留白。

两个组件均取消悬停时的 105% 图片放大，避免再次裁切边缘；Best Sellers 的颜色切图、New Arrivals 的悬停替换图及卡片上浮效果保留，替换图同样完整显示。

## 验证

### Shopify 发布记录

店铺：`gv1j1n-cf.myshopify.com`。四张原图先上传到 Shopify Files，再更新 Collection 的 image。已逐项通过 Admin API 回读确认图片地址和替代文本。

| 分类 handle | Collection ID | 图片 |
|---|---|---|
| winter-gloves | `gid://shopify/Collection/325298028679` | [Shopify 图片](https://cdn.shopify.com/s/files/1/0764/6402/9831/collections/ozero-category-winter-gloves.png?v=1788855891) |
| sport | `gid://shopify/Collection/325297930375` | [Shopify 图片](https://cdn.shopify.com/s/files/1/0764/6402/9831/collections/ozero-category-sport.png?v=1788855896) |
| work | `gid://shopify/Collection/325297963143` | [Shopify 图片](https://cdn.shopify.com/s/files/1/0764/6402/9831/collections/ozero-category-work.png?v=1788855901) |
| accessories | `gid://shopify/Collection/325298061447` | [Shopify 图片](https://cdn.shopify.com/s/files/1/0764/6402/9831/collections/ozero-category-accessories.png?v=1788855908) |

### 本地配图实现验证（上传前）

- 首页 composable 现有测试：2 个文件、11 项通过。
- 本次修改的 Vue/TypeScript 文件 ESLint 通过。
- 默认构建输出目录遇到 Windows EPERM 文件占用；使用相同开发环境变量、独立 Nitro 输出目录 `.output-category-check` 完成全量构建，退出码 0。
- 在构建产物上检查 1440px 和 390px 视口：四张本地图均通过 Nuxt Image WebP 加载，桌面四列、手机两列，无横向溢出；已检查截图。

## 素材与完整生成提示词

原始生成 PNG 保存于 `public/generated/`，源文件尺寸为 1086 × 1448。

### winter-gloves

文件：`public/generated/category-winter-gloves.png`

```text
Use case: product-mockup. Create one photorealistic premium outdoor ecommerce category product photograph, portrait 3:4 composition. Subject: A matched pair of substantial black insulated winter gloves, five fingers each, plush charcoal fleece cuff, articulated stitched panels and lightly textured grip palm. One glove palm down, one palm up, arranged diagonally without hiding fingers. Seamless pale warm gray studio floor and background, soft directional daylight from upper left, subtle realistic contact shadows, restrained refined catalog styling. Product centered in upper-middle, completely visible with generous 12 percent side margins, occupying around 65 percent image width. Bottom 23 percent left empty for website label overlay. Camera near overhead, crisp material textures, believable physical construction, no scenery, no people, no hands, no props, no text, no logos, no watermark. This is a category illustration, not a specific SKU. Generate a single standalone image, not a collage.
```

### sport

文件：`public/generated/category-sport.png`

```text
Use case: product-mockup. Create one photorealistic premium outdoor ecommerce category product photograph, portrait 3:4 composition. Subject: A matched pair of slim black and graphite full-finger running and cycling gloves, breathable stretch knit, subtle silicone grip on palm and fingertips, short fitted cuffs. One glove palm down, one palm up, arranged diagonally without hiding fingers. Seamless pale warm gray studio floor and background, soft directional daylight from upper left, subtle realistic contact shadows, restrained refined catalog styling. Product centered in upper-middle, completely visible with generous 12 percent side margins, occupying around 65 percent image width. Bottom 23 percent left empty for website label overlay. Camera near overhead, crisp material textures, believable physical construction, no scenery, no people, no hands, no props, no text, no logos, no watermark. This is a category illustration, not a specific SKU. Generate a single standalone image, not a collage.
```

### work

文件：`public/generated/category-work.png`

```text
Use case: product-mockup. Create one photorealistic premium outdoor ecommerce category product photograph, portrait 3:4 composition. Subject: A matched pair of rugged golden tan leather work gloves, five fingers each, natural grain leather, reinforced palms, visible double stitching, short suede cuffs. One glove palm down, one palm up, arranged diagonally without hiding fingers. Seamless pale warm gray studio floor and background, soft directional daylight from upper left, subtle realistic contact shadows, restrained refined catalog styling. Product centered in upper-middle, completely visible with generous 12 percent side margins, occupying around 65 percent image width. Bottom 23 percent left empty for website label overlay. Camera near overhead, crisp material textures, believable physical construction, no scenery, no people, no hands, no props, no text, no logos, no watermark. This is a category illustration, not a specific SKU. Generate a single standalone image, not a collage.
```

### accessories

文件：`public/generated/category-accessories.png`

```text
Use case: product-mockup. Create one photorealistic premium outdoor ecommerce category product photograph, portrait 3:4 composition. Subject: A charcoal rib-knit cuffed winter beanie and a neatly folded oatmeal wool scarf arranged together as a compact premium cold-weather accessories still life. Rich realistic knit texture. Seamless pale warm gray studio floor and background, soft directional daylight from upper left, subtle realistic contact shadows, restrained refined catalog styling. Product centered in upper-middle, completely visible with generous 12 percent side margins, occupying around 65 percent image width. Bottom 23 percent left empty for website label overlay. Camera near overhead, crisp material textures, believable physical construction, no scenery, no people, no hands, no props, no text, no logos, no watermark. This is a category illustration, not a specific SKU. Generate a single standalone image, not a collage.
```
