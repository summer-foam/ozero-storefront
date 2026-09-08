# Shopify Announcement Bar 与全站导航配置

首页及全站共用的 Announcement Bar、Header 主导航和 Footer 导航已迁移到 Shopify。公告通过商家自有 Metaobject 管理，Header/Footer 通过 Shopify Navigation Menu 管理；Nuxt 组件只消费稳定类型，不直接访问 Storefront GraphQL 原始字段。

当前阶段只维护英文内容。Announcement 定义已启用翻译能力，菜单以后需要多语言时可以在 Shopify 中增加翻译，不需要改变 Nuxt 组件接口。

## 1. Announcement Bar Metaobject

测试店 `gv1j1n-cf.myshopify.com` 已创建 `announcement_bar` 定义，开启 Storefront `PUBLIC_READ`、Active/Draft 状态和翻译能力。

| 后台字段 | Key | 类型 | 必填 | 用途 |
|---|---|---|---|---|
| Message | `message` | Single line text | 是 | 公告主文案 |
| Sub text | `sub_text` | Single line text | 否 | 主文案后的补充说明 |
| Link URL | `link_url` | Single line text | 否 | 站内相对路径或外部 HTTPS 地址 |
| Text color | `text_color` | Color | 否 | 单条公告文字颜色 |
| Sort order | `sort_order` | Integer | 是 | 数字越小越靠前 |
| Enabled | `enabled` | Boolean | 是 | 控制记录是否显示 |

已写入 3 条 Active 英文记录：

| Handle | Message | Link | Sort |
|---|---|---|---:|
| `shipping` | Free shipping on orders over USD 100+ | `/collections/sale` | 1 |
| `social` | Post on socials, unlock exclusive discounts | `/blog` | 2 |
| `returns` | Free 30-day returns, no questions asked | — | 3 |

前端保留原有每 5 秒轮播、鼠标悬停/键盘聚焦暂停、关闭和按内容指纹重新显示的行为。修改 Shopify 公告内容后，旧的关闭记录不会永久隐藏新内容。

## 2. Shopify Navigation Menu

### Header：`main-menu`

| 顺序 | Label | URL |
|---:|---|---|
| 1 | Women | `/collections/women` |
| 2 | Men | `/collections/men` |
| 3 | Beanie & Scarf | `/collections/beanie-scarf` |
| 4 | Sport | `/collections/sport` |
| 5 | Work | `/collections/work` |
| 6 | Sale | `/collections/sale` |
| 7 | Blog | `/blog` |

`Sale` 仍会映射为移动菜单中的强调链接。Header 的账户、订单、搜索、购物车和市场切换属于应用功能入口，不由 Shopify 主菜单覆盖。

### Footer：`footer`

Footer 使用一级菜单项作为列标题，二级菜单项作为链接：

- **Shop**：Winter Gloves、Beanie & Scarf、Sport Gloves、Work Gloves、Accessories、Sale。
- **Help**：Track Order、FAQ、Shipping、Returns、Contact。
- **Company**：About OZERO、Blog、Privacy Policy、Terms of Service。

Footer 品牌 Logo、tagline 和版权信息仍属于 Nuxt 布局，不属于 Shopify Menu。

## 3. 数据流

```text
Shopify announcement_bar Metaobjects + main-menu + footer
  → Storefront GraphQL SiteChrome
  → GET /api/shopify/site-chrome
  → Shopify announcement/menu adapters
  → useSiteChrome()
  → default layout
  → AnnouncementBar + AppHeader + AppFooter
```

主要实现文件：

- `services/shopify/content.ts`：一次 Storefront GraphQL 请求读取公告、主菜单、Footer 菜单和 Shopify 主域名。
- `services/adapters/shopify-announcement.adapter.ts`：过滤、排序并映射公告记录。
- `services/adapters/shopify-menu.adapter.ts`：映射嵌套菜单、站内/站外链接和 Sale 强调状态。
- `server/api/shopify/site-chrome.get.ts`：隐藏私有 Storefront Token，输出稳定类型并设置缓存。
- `composables/useSiteChrome.ts`：按模块组合 Shopify 内容与本地英文回退。
- `services/mock/site-chrome.mock.ts`：迁移前的 Announcement/Header/Footer 英文内容。

旧 Tarbo `/Home/GetBroadcasts` wrapper、RawBroadcast adapter 和 JSON fixture 已移除。

## 4. URL 与多语言处理

测试店的 Online Store 主语言是中文，Storefront API 会把相对菜单 URL 自动返回为 `/zh/...`。Nuxt 当前只启用 `en` 和 `ja`，因此菜单适配器会在已知 Headless 路由前移除 Shopify 的语言段，再由 `localePath()` 按当前 Nuxt locale 添加正确前缀。

例如：

```text
Shopify Storefront: /zh/collections/women
Adapter:            /collections/women
Nuxt English:       /collections/women
Nuxt Japanese:      /ja/collections/women
```

普通业务路径（例如 `/us/summer`）不会被误判为语言前缀。外部 URL 保持完整地址，并以新窗口打开且附加 `noopener noreferrer`。

## 5. 回退和缓存

三个模块独立回退：

- Shopify 请求失败时，全部使用 `services/mock/site-chrome.mock.ts`。
- Announcement 为空或全部被禁用时，仅公告使用本地回退。
- `main-menu` 为空时，仅 Header 使用本地回退。
- `footer` 为空或没有有效二级链接时，仅 Footer 使用本地回退。

接口响应使用 `public, max-age=60, s-maxage=300`。后台修改后无需重新构建 Nuxt，共享缓存最长约 5 分钟更新。

## 6. 权限与验证

Storefront Token 需要 `unauthenticated_read_content`。使用 Shopify CLI 管理菜单时需要：

```bash
shopify store auth --store gv1j1n-cf.myshopify.com \
  --scopes read_online_store_navigation,write_online_store_navigation
```

代码验证：

```bash
pnpm test test/unit/adapters/shopify-announcement.adapter.test.ts \
  test/unit/adapters/shopify-menu.adapter.test.ts \
  test/unit/services/shopify/content.test.ts \
  test/unit/composables/useSiteChrome.test.ts \
  test/unit/composables/useAnnouncementBar.test.ts \
  test/unit/components/layout/SiteChromeComponents.test.ts
pnpm typecheck
pnpm build:dev
```

联调时请求 `/api/shopify/site-chrome`，应返回 3 条公告、7 个 Header 链接、3 个 Footer 分组和 15 个 Footer 链接，并且站内链接不包含 `/zh/`。
