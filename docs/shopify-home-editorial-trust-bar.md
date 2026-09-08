# Shopify 首页 Editorial Banner 与 Trust Bar 配置

首页品牌 Editorial Banner 和 Trust Bar 通过 Shopify Storefront API 读取商家自有 Metaobjects。当前只维护英文内容；两个定义均已启用 `translatable` capability，后续可通过 Shopify Translate & Adapt 增加语言版本，无需更改字段结构。

## 1. Metaobject 定义

2026-09-07 已在 `gv1j1n-cf.myshopify.com` 创建以下定义，并开启 Storefront `PUBLIC_READ`、Active/Draft 状态和翻译能力。

### `home_editorial`

| 后台字段 | Key | 类型 | 必填 | 用途 |
|---|---|---|---|---|
| Eyebrow | `eyebrow` | Single line text | 否 | 标题上方的小字 |
| Heading | `heading` | Multi-line text | 是 | 主标题，允许换行 |
| Body | `body` | Multi-line text | 是 | 品牌说明 |
| Image | `image` | File reference（Image） | 是 | 左侧 Editorial 图片 |
| Image alt text | `image_alt` | Single line text | 否 | 图片替代文本；为空时读取 Shopify 文件 alt，最后回退 Heading |
| Button label | `button_label` | Single line text | 是 | CTA 文案 |
| Button URL | `button_url` | Single line text | 是 | 支持 `/about` 等站内路径 |

这是单内容模块。若后台出现多条 Active 记录，前端按 Storefront API 顺序选取第一条字段完整的记录。

### `home_trust_item`

| 后台字段 | Key | 类型 | 必填 | 用途 |
|---|---|---|---|---|
| Label | `label` | Single line text | 是 | 展示文案 |
| Lucide icon | `icon` | Single line text | 是 | Lucide 图标名，如 `truck`、`rotate-ccw` 或完整的 `i-lucide-truck` |
| Link URL | `link_url` | Single line text | 否 | 可选站内或外部链接 |
| Sort order | `sort_order` | Integer | 是 | 数字越小越靠前 |
| Enabled | `enabled` | Boolean | 是 | 关闭后即使记录为 Active 也不展示 |

前端只接受由小写字母、数字和连字符组成的 Lucide 名称。无效图标会安全回退到 `i-lucide-circle-check`，不会把后台文本直接当作任意组件名执行。

## 2. 已写入的英文内容

### Editorial

| Handle | Heading | CTA | 状态 |
|---|---|---|---|
| `philosophy` | `Grip the World.\nFeel Everything.` | `Read More` → `/about` | Active |

Editorial 图片复用了测试店已有的 Shopify MediaImage，因此 Storefront 返回 Shopify CDN 地址，不依赖远程 Unsplash 图片。

### Trust Bar

| Handle | Label | Icon | Link | Sort | Enabled | 状态 |
|---|---|---|---|---:|---|---|
| `shipping` | Free Shipping on orders USD 100+ | `truck` | `/policies/shipping` | 1 | true | Active |
| `returns` | Free Returns | `rotate-ccw` | `/policies/returns` | 2 | true | Active |
| `reviews` | 4.8 from 3,200+ reviews | `star` | — | 3 | true | Active |

修改后台内容后不需要重新构建 Nuxt；接口使用 `public, max-age=60, s-maxage=300`，共享缓存最长约 5 分钟更新。

## 3. Storefront 读取流程

```text
Shopify home_editorial + home_trust_item Metaobjects
  → Storefront GraphQL HomeSupportingContent
  → GET /api/shopify/home-sections
  → Shopify adapters
  → useHomePage()
  → EditorialBanner + TrustBar
```

主要实现文件：

- `services/shopify/content.ts`：一次 GraphQL 请求读取两个 Metaobject 类型。
- `services/adapters/shopify-home-editorial.adapter.ts`：必填字段过滤、图片/CTA 映射。
- `services/adapters/shopify-home-trust-item.adapter.ts`：排序、启用状态、Lucide 图标规范化。
- `server/api/shopify/home-sections.get.ts`：隐藏私有 Storefront Token 并设置缓存。
- `composables/useHomePage.ts`：聚合 Shopify 内容与本地回退。

## 4. 回退策略

以下任一情况会按模块独立使用 `services/mock/home-content.mock.ts` 中迁移前的英文内容：

- `/api/shopify/home-sections` 请求失败；
- 没有 Active Editorial，或其 Heading、Body、Image、Button label、Button URL 不完整；
- Trust Item 列表为空，或全部记录被禁用/过滤。

Editorial 与 Trust Bar 共用一次请求，但返回结果会独立判断。例如 Editorial 配置错误时，仍可继续展示有效的 Shopify Trust Items。

## 5. 验证

```bash
pnpm test test/unit/adapters/shopify-home-editorial.adapter.test.ts \
  test/unit/adapters/shopify-home-trust-item.adapter.test.ts \
  test/unit/components/sections/TrustBar.test.ts \
  test/unit/services/shopify/content.test.ts \
  test/unit/composables/useHomePage.shopify.test.ts
pnpm build:dev
```

若前端始终显示回退内容：

1. 确认两个定义的 Type 与本文完全一致。
2. 确认记录为 Active，Trust Item 的 Enabled 为 true。
3. 确认定义开启 Storefront access。
4. 请求 `/api/shopify/home-sections`，检查是否返回 `editorial` 和 `trustItems`。
5. 若返回 502，检查 Storefront Token 是否具备读取 Metaobjects 的权限。
