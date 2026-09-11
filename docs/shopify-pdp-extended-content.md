# Shopify PDP 扩展内容

Shopify 模式下，PDP 的 Features、规格分组和视频经商品详情查询和适配器返回稳定的 `ProductDetail` 数据。购买面板和 Features 折叠区复用现有交互；规格与视频区只在存在内容时显示。

## 空值原因与修复

原 `mapShopifyProductDetail()` 将 `features`、`specGroups`、`videos` 固定为 `[]`；商品查询没有读取 `media`，`useProductDetail.fetchVideos()` 也固定返回空页。2026-09-09 实际检查 Shopify 测试目录发现：48 件商品均已在描述 HTML 中保存 Features 和规格，但均没有关联视频媒体。

现在的链路是：

```text
PDP → useProductDetail → /api/shopify/catalog?operation=product
    → Shopify descriptionHtml + media
    → shopify-product-content.adapter → ProductDetail
    → ProductDetailsList / ProductDetailsAccordion / ProductSpecs / ProductVideos
```

字段解析全部位于 `services/adapters/`，页面和组件不读取 Shopify 原始字段。不需要修改商品后台数据，也不需要新增 Metafield 定义。

## Features 与规格内容格式

兼容当前 [测试目录导入格式](shopify-test-catalog.md)：

```html
<p>商品介绍</p>
<h3>Features</h3>
<ul><li><strong>Warmth</strong>: Insulating construction</li></ul>
<h3>Materials &amp; Care</h3>
<ul><li><strong>Care</strong>: Machine wash cold</li></ul>
<h3>Performance</h3>
<ul><li><strong>Protection</strong>: Wind resistance</li></ul>
<h3>Fit &amp; Product</h3>
<ul><li><strong>Fit</strong>: Regular fit</li></ul>
```

- `Features` 列表转换为标题、描述和默认 `i-lucide-circle-check` 图标。
- `Materials & Care`、`Performance`、`Fit & Product` 转换为规格分组；保留分组与条目顺序。
- 支持 h1–h6 标题、ul/ol 列表、strong/b 标签与外层 div/section/article。标题匹配忽略大小写；空行和缺少值的条目不展示。
- 使用 `parse5` 提取纯文本和解码 HTML 实体；脚本、样式等内容被忽略，没有 `v-html`。
- 有扩展内容时，独立 `description` 使用首个扩展区之前的介绍，避免品牌故事区域重复展示全部 Features/规格；普通商品描述保持原值。
- 仅识别以上已验证的导入标题，不把配送等其它营销列表当成规格。若后台改用其他标题、表格或自定义字段，需要同步调整数据契约和适配器。
- Shopify 查询继续传递当前市场的 country/language；目前测试商品在英文和日文市场均使用同一套英文商品内容。日文 UI 标签已补齐，翻译商品内容时需同时约定可识别的内容标题。

## 视频

商品详情独立查询 `media(first: 250)`；商品列表、集合、搜索不额外查询视频。支持：

- Shopify `Video`：选取第一个有效 HTTPS MP4/WebM source，使用原生播放器，开启 controls/playsinline，`preload="none"`，不自动播放。
- Shopify `ExternalVideo`：读取 YouTube/Vimeo 的 originUrl、embedUrl 和封面；仅允许对应平台的 HTTPS 嵌入地址，点击封面后加载播放器。切换内容后重置播放器。
- 过滤重复、不支持、未处理完成或地址无效的媒体；没有视频时返回空数组并隐藏视频区，不生成占位素材。

`ProductVideo` 新增可选 `embedUrl`、`mimeType`，原有字段保持兼容。`fetchVideos(productId, pageIndex, pageSize)` 在 `fetchBySlug()` 后对当前已加载商品的视频做内存分页，页码从 1 开始；不额外请求 Tarbo。商品 ID 不匹配或商品不存在时返回空页。分页参数必须为正整数。商品/市场请求使用递增序号保护，较早请求的延迟响应不会覆盖当前商品的视频缓存或推荐商品 ID。

运营需在 Shopify 商品的媒体中添加对应视频，等待处理完成，并确保商品可在 Headless 渠道读取。视频标题来自媒体 alt，缺失时使用商品标题。Storefront `Video` 未提供字幕轨道，此版本不会生成空字幕；外部视频的字幕在 YouTube/Vimeo 管理。

API 参考：[查询商品媒体](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/products-collections/getting-started)、[ExternalVideo](https://shopify.dev/docs/api/storefront/2026-07/objects/ExternalVideo)。

## 验证

- 真实 Shopify 返回的 48 件商品可提取 192 条 Features、144 个规格分组，无遗漏商品；视频媒体总数为 0。
- 回归测试覆盖实际 HTML 结构、纯文本提取、空数据、媒体映射与过滤、PDP 专属 GraphQL 字段、视频分页和播放器交互。
- 生产预览中英文/日文商品详情 API 与 SSR 检查通过；浏览器已验证购买面板 Features 联动、折叠内容与规格值显示。折叠正文按需挂载，因此只读 SSR 脚本检查标题，正文通过 API 与浏览器展开验证。
- 最终全量测试 `pnpm test --maxWorkers=4`：138 个文件、660 条测试通过。本机默认并发复跑曾触发现有公告栏/订阅弹窗测试的 5 秒超时；降低并发后全量通过，没有修改这些测试或超时阈值。
- `pnpm build:dev` 通过；变更文件 ESLint 与 GraphQL schema 校验通过。
- 在已启动的开发服务或生产预览上运行以下只读检查，可验证英文/日文 API 和 SSR 内容。默认检查 `ozero-thermal-glove`，不写入 Shopify。

```powershell
node scripts/shopify-pdp-smoke.mjs --live
# 可选：指定预览地址和含扩展内容的测试商品
$env:PDP_SMOKE_BASE_URL = 'http://localhost:3100'
$env:PDP_SMOKE_HANDLE = 'ozero-thermal-glove'
node scripts/shopify-pdp-smoke.mjs --live
```

完整质量门禁：`pnpm test`、`pnpm build:dev`。真实视频播放联调需要先提供并关联对应商品的视频素材。
