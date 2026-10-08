# Shopify 首页轮播图配置

Nuxt 首页通过 Shopify Storefront API 读取 `home_banner` Metaobject。Banner 内容仅维护英文；商品和集合仍按现有 Market 配置加载。

## 1. 创建 Metaobject 定义

在 Shopify Admin 中打开 **Settings → Custom data → Metaobjects → Add definition**：

- Name：`Homepage banner`
- Type：`home_banner`（必须完全一致）
- 开启 **Storefronts access**
- 开启 **Active-draft status**

依次添加下列字段。字段 Key 必须完全一致，否则 Storefront API 无法映射：

| Name | Key | Shopify 类型 | 必填 | 用途 |
|---|---|---|---|---|
| Eyebrow | `eyebrow` | Single line text | 否 | 主标题上方的短标签 |
| Heading | `heading` | Multi-line text | 是 | Banner 主标题；保留用于视觉断行的换行符 |
| Description | `description` | Multi-line text | 否 | 主标题下方的描述 |
| Desktop image | `desktop_image` | File（仅图片） | 是 | 全屏背景图 |
| Primary button label | `primary_button_label` | Single line text | 否 | 主按钮文字，默认 `Shop Now` |
| Primary button URL | `primary_button_url` | Single line text | 否 | 主按钮路径，默认 `/` |
| Secondary button label | `secondary_button_label` | Single line text | 否 | 次按钮文字，默认 `Explore All` |
| Secondary button URL | `secondary_button_url` | Single line text | 否 | 次按钮路径，默认 `/` |
| Sort order | `sort_order` | Integer | 否 | 数字越小越靠前；未填写或无效值排在最后 |

按钮 URL 使用 Single line text 是为了允许 Nuxt 相对路径，例如 `/collections/winter-gloves`、`/product/example` 或 `/about`。外部链接可以填写完整的 `https://...` URL。

## 2. 添加和发布 Banner

在 Shopify Admin 中打开 **Content → Metaobjects → Homepage banner → Add entry**：

1. 填写英文标题、描述、按钮和排序。
2. 上传横向背景图。建议至少 `1920 × 1080`，主体尽量放在画面右侧，为左侧文字预留安全区。
3. 将状态设为 **Active**，然后保存。
4. 至少创建两条 Active 记录，首页才会显示轮播控制和自动播放；一条记录会显示为静态 Hero。

草稿记录不会出现在 Storefront API 中。缺少 Heading 或 Desktop image 的异常记录也会被前端过滤。

### 已导入的本地 mock 数据

2026-09-07 已在 `gv1j1n-cf.myshopify.com` 创建 `home_banner` 定义，并按 `services/mocks/home.fixture.json` 写入以下 Active 条目：

| Handle | Eyebrow | Heading | Primary URL | Sort order |
|---|---|---|---|---:|
| `new-season` | New Season | `Engineered for\nEvery Element` | `/collections/winter-gloves` | 1 |
| `trail-ready` | Trail Ready | `Grip Every\nSummit` | `/collections/winter-gloves` | 2 |
| `everyday-warmth` | Everyday Warmth | `Comfort for\nthe Commute` | `/collections` | 3 |

2026-09-29 删除 `ski-gloves` 合集后，`trail-ready` 的线上主按钮链接与本地 Mock 横幅同步改为 `/collections/winter-gloves`，Shopify 字段回读确认。

每条记录还显式保存了 mock adapter 使用的 Primary CTA `Shop Now`、Secondary CTA `Explore All` 和 Secondary URL `/`。三张本地图片均已成为 Shopify Files 中状态为 `READY` 的图片引用；前两张为本次上传，第三张复用已有文件。

Admin API 回读确认定义字段、Active 状态及图片引用完整；使用 `.env.development` 中现有私有 Storefront Token 的真实 Storefront API 查询也返回 3 条记录，顺序字段、标题换行和 Shopify CDN 图片均验证通过。

## 3. Storefront API 权限

生成私有 Storefront Token 的 Headless/Custom App 必须允许：

- `unauthenticated_read_metaobjects`
- 现有商品目录所需的 `unauthenticated_read_product_listings`

如果新增权限后 Shopify 要求重新生成 Token，请同步更新服务器环境变量：

```dotenv
NUXT_PUBLIC_USE_MOCK=false
NUXT_SHOPIFY_STORE_DOMAIN=your-store.myshopify.com
NUXT_SHOPIFY_STOREFRONT_PRIVATE_TOKEN=your-private-storefront-token
NUXT_SHOPIFY_STOREFRONT_API_VERSION=2026-07
```

Token 只保存在服务端环境变量中，不得放入 `NUXT_PUBLIC_*`。
`NUXT_PUBLIC_USE_MOCK=true` 时首页继续显示本地 fixture，不会请求 Shopify Banner；联调和生产环境必须设为 `false`。

## 4. Nuxt 读取流程

```text
Shopify home_banner Metaobjects
  → Storefront GraphQL
  → GET /api/shopify/content
  → shopify-home-banner adapter
  → useHomePage()
  → HeroSection
```

服务端接口缓存 60 秒，CDN/shared cache 缓存 5 分钟。后台保存后，线上内容可能需要最多约 5 分钟刷新。

轮播默认每 5 秒切换并循环播放，支持上一张/下一张、分页圆点、播放/暂停、鼠标悬停暂停和移动端左右滑动。系统启用 `prefers-reduced-motion` 时不会自动播放。

当没有 Active Banner、所有 Banner 均缺少必要字段，或 Banner API 暂时失败时，首页会隐藏整个 Hero，其他首页内容继续显示。

## 5. 排查

- 首页没有 Hero：确认定义 Type 是 `home_banner`、记录为 Active、Heading 和 Desktop image 均已填写。
- 接口返回 503：确认服务器已配置 Shopify 域名和私有 Storefront Token。
- 接口返回 502：检查 Token 是否有 `unauthenticated_read_metaobjects` 权限，以及定义是否开启 Storefronts access。
- 后台修改没有立即出现：等待共享缓存过期，或在开发环境重启/刷新 Nuxt 数据。
- 图片不显示：确认使用 Shopify 文件选择器上传图片，返回地址应来自 `cdn.shopify.com`。

Shopify 参考：[Metaobjects](https://shopify.dev/docs/apps/build/metaobjects)、[Storefront API metaobjects query](https://shopify.dev/docs/api/storefront/latest/queries/metaobjects)。
