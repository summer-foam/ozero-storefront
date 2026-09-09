# Shopify About、FAQ 与政策页

## 当前状态

2026-09-08 已接入现有 Nuxt 页面，并在 `gv1j1n-cf.myshopify.com` 创建四个商家自有 Metaobject 定义。各定义开启 Storefront `PUBLIC_READ`、Active/Draft 和翻译能力，沿用首页内容的商家自有模型，供后台与 Translate & Adapt 等应用共同维护。

2026-09-08 按用户要求将原有本地英文 mock 示例上传并发布到 Shopify：About 的 6 个分区、9 个子项目和 2 张原有配图，FAQ 的 5 个分类、17 条问答，以及原先为空的配送、退换货、服务条款。隐私政策保留后台已有正文，未覆盖。

About 文案来自原有英文翻译及页面数据，FAQ 与政策来自 `data/support.ts`；配图已上传至 Shopify Files 并关联分区。政策正文保留示例原文中的 `Last updated: July 1, 2026`，该日期不是此次上传时间。导入结果和核对记录保存在 gitignored `tmp/support-content/mock-import-result.json` 与 `mock-upload-verification.json`。后续内容直接在 Shopify 后台维护。

空内容仍显示当前语言的“正在更新中”（英文 `Content is being updated.`，日文 `ただいま内容を更新中です。`）。请求失败显示错误和重试，不能用本地占位内容掩盖失败。

| Nuxt 路由 | Shopify 来源 | 展示方式 |
|---|---|---|
| `/about` | `about_section` + `about_item` | 保留 Hero、Mission、Craft、Values、Process、CTA 六个原有分区 |
| `/faq` | `faq_category` + `faq_item` | 保留分类目录、问题折叠和帮助入口 |
| `/policies/shipping` | `shop.shippingPolicy` | Nuxt 政策组件 |
| `/policies/returns` | `shop.refundPolicy` | Nuxt 政策组件 |
| `/policies/privacy` | `shop.privacyPolicy` | Nuxt 政策组件 |
| `/policies/terms` | `shop.termsOfService` | Nuxt 政策组件 |

英文及日文路由共用内容定义，Storefront 查询通过 `@inContext(language: ...)` 获取 Shopify 翻译。后台未提供翻译时遵循 Shopify 的源语言返回规则，不自动生成译文。缓存键和 API 查询包含 locale，切换语言不会复用另一语言的页面数据。

## 1. 定义与初始化

定义结构保存在 [`scripts/shopify-support-setup.py`](../scripts/shopify-support-setup.py)。现有店铺已经初始化；其他店铺可以先生成可审阅的字段配置，再执行创建：

```powershell
shopify store auth --store <your-store>.myshopify.com --scopes read_metaobject_definitions,write_metaobject_definitions
python scripts/shopify-support-setup.py --store <your-store>.myshopify.com
python scripts/shopify-support-setup.py --store <your-store>.myshopify.com --apply
```

脚本适用于当前 Windows 开发环境，依赖 Shopify CLI 与 Python。生成文件在 gitignored `tmp/support-content/`。重复运行会校验已有字段、引用约束、发布/翻译能力和 Storefront 权限；遇到不兼容结构停止，不覆盖已有定义或内容。运行时只需要既有私有 Storefront Token，不需要 Admin Token。

已创建定义：

| Type | Definition ID |
|---|---|
| `about_section` | `gid://shopify/MetaobjectDefinition/24102961287` |
| `about_item` | `gid://shopify/MetaobjectDefinition/24103026823` |
| `faq_category` | `gid://shopify/MetaobjectDefinition/24103059591` |
| `faq_item` | `gid://shopify/MetaobjectDefinition/24103125127` |

## 2. 填写 About

在 Shopify 后台「内容 → 元对象」进入 **About - section**。创建分区记录时，必须将 handle 设置为下列固定值，标题可自由修改或翻译：

| Handle | 使用的字段 | 子项目用途 |
|---|---|---|
| `hero` | title、body、image、image_alt、两组 button 字段（页名小字沿用本地翻译） | 无 |
| `mission` | eyebrow、title、body、secondary_body | 无 |
| `craft` | eyebrow、title、body、image、image_alt | 指标：value + title |
| `values` | eyebrow、title | 价值观卡片：icon + title + body |
| `process` | eyebrow、title | 流程：kicker + title + body |
| `cta` | eyebrow、title、两组 button 字段 | 无 |

- `title` 为必填多行文本，`body`、`secondary_body` 为多行文本。
- `image` 为图片文件引用；替代文本优先用 `image_alt`，然后用 Shopify 图片说明和分区标题。
- 主按钮为 `button_label` / `button_url`，副按钮为 `secondary_button_label` / `secondary_button_url`。URL 支持 `/blog` 等站内绝对路径及 HTTPS 外部链接；不安全 URL 或不完整按钮不显示。
- `enabled` 未填视为启用，显式关闭则不显示该分区内容；空分区或缺图显示更新提示。
- 在 **About - metric, value or step** 中创建子项目，`section` 用后台选择器关联 Craft、Values 或 Process 分区。关联使用真实 Metaobject reference，不依赖可翻译的分类文字。
- 子项目 `title` 必填，`sort_order` 数字越小越靠前；`icon` 支持 `shield-check` 或 `i-lucide-shield-check` 形式的 Lucide 图标名。
- 将填写完成的分区及子项目设为 **Active**。Draft 不在前台公开。

## 3. 填写 FAQ

1. 在 **FAQ - category** 创建分类，填写 `title`、`description` 和 `sort_order`。Handle 是分类锚点，建议使用稳定英文短名，如 `orders`。
2. 在 **FAQ - question** 填写 `question`、`answer`，用 `category` 选择器关联分类，再设置 `sort_order`。
3. 分类和问题均设为 Active。`enabled=false` 会隐藏记录；不完整问题或无法关联到可见分类的问题不会显示。

答案采用多行纯文本，保留换行，不把文本当作 HTML 执行。分类没有有效问题时保留分类版式并显示更新提示。只有实际可见问答才生成 FAQPage JSON-LD；空页不生成空 FAQ schema。

如需通过 Admin API 自动写入，使用 `metaobjectUpsert`，先保持 Draft，审核内容后再发布。以下仅为草稿分类示例，不会自动执行：

```graphql
mutation SupportCategoryDraft {
  metaobjectUpsert(
    handle: { type: "faq_category", handle: "orders" }
    metaobject: {
      fields: [{ key: "title", value: "Orders" }, { key: "sort_order", value: "1" }]
      capabilities: { publishable: { status: DRAFT } }
    }
  ) {
    metaobject { id handle }
    userErrors { field message }
  }
}
```

## 4. 填写政策

在 Shopify「设置 → 政策」维护配送、退款、隐私和服务条款，保存后 Nuxt 自动读取。政策不需要再建 Pages 或 Metaobjects。

- 正文使用 H2 表示章节、H3 表示子章节，前端自动生成侧边目录；没有标题的正文仍正常展示。
- Nuxt 保留段落、强调、列表、链接、表格等语义，通过项目字体、颜色、间距和响应式 CSS 呈现；不嵌入 Shopify 主题页面。
- 服务端通过 `sanitize-html` 白名单清理脚本、事件、iframe、上游 class/style 等，再用 `parse5` 生成唯一章节 ID。正文原有 `#anchor` 跳转会映射到新的 ID，避免目录改写破坏内部链接。
- Native Storefront `ShopPolicy` 没有更新时间字段，不伪造页面头部的“更新日期”；正文中的真实更新时间按原文展示。
- 政策正文不为空时以后台内容为准；清理后为空的正文显示更新提示。

## 5. 读取与缓存

```text
Nuxt 页面 → useSupportContent / useSupportPolicy
  → services/api/shopify-support.ts
  → GET /api/shopify/support?page=about|faq|shipping|returns|privacy|terms&locale=en|ja
  → Storefront GraphQL → support adapter → types/support.ts → Nuxt 组件
```

About 和 FAQ 各自读取对应类型，并完整跟随 cursor 分页。政策查询独立于 Metaobjects，About 配置不影响政策页。

接口成功响应设置 `public, max-age=60, s-maxage=300`，后台修改通常在最多约五分钟的共享缓存窗口后可见。未配置或上游错误分别返回 503/502，错误响应 `no-store`，不暴露上游消息或 Token。无效 page/locale 返回 400。SSR 通过 `useAsyncData` 注入内容，客户端切页和语言切换按键重新加载；SEO 包括 canonical、Open Graph 和对应结构化数据。

## 6. 验证

```powershell
pnpm test
pnpm typecheck
pnpm build:dev
python scripts/support-browser-check.py --base http://localhost:3001
```

浏览器脚本仅读取页面和接口，检查六个页面、目录、390px 手机布局、日文内容或空状态及 canonical，并在浏览器内拦截接口验证填充后的 About 图片/按钮/卡片和 FAQ 失败、重试、折叠。截图输出至 `tmp/support-content/`；测试不向店铺发布文案。

### 本次验证记录（2026-09-08）

- 全量测试：129 个文件、603 项测试通过。
- Nuxt typecheck 与本次代码的定向 ESLint 通过。
- Storefront 查询、定义创建/查询及文档 Upsert 示例均通过 Shopify GraphQL 校验。
- 桌面/手机、日文空状态、政策客户端切换及 FAQ 重试/折叠浏览器验证通过，无浏览器运行时错误。
- 默认 `pnpm build:dev` 完成客户端和 SSR 编译，但 `.output` 下已有原生模块被本机进程占用，清理输出时触发 EPERM。使用相同 `.env.development`、Nuxt `loadNuxt`/`buildNuxt` 构建入口及独立 buildDir/output 后完整构建通过；输出位于 gitignored `tmp/support-content/output/`。
- 隔离构建产物启动后，六个路由的生产模式 SSR 和真实 Shopify API 均返回 200，并核实已有隐私正文及其他页面空状态。
- 示例上传后再次核对真实接口：6 个 About 分区、9 个子项目、2 张 Shopify 配图、5 个 FAQ 分类、17 条问答及三份政策全文均与本地来源一致，隐私政策与上传前完全一致。
- 上传后重新运行浏览器检查通过：六页桌面/手机显示、日文内容及 canonical、政策客户端切页和目录、FAQ 失败重试及折叠，无浏览器运行时错误。

参考：[ShopPolicy](https://shopify.dev/docs/api/storefront/2026-07/objects/ShopPolicy)、[Storefront Metaobjects](https://shopify.dev/docs/api/storefront/2026-07/queries/metaobjects)、[Metaobject 定义](https://shopify.dev/docs/api/admin-graphql/2026-07/mutations/metaobjectDefinitionCreate)。
