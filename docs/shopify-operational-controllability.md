# Shopify 运营可控性整合说明

日期：2026-11-26

本次改造将原先硬编码在前端配置或环境变量中的 5 项运营能力统一收口至 Shopify 后台，运营在 Shopify Admin 调整后无需改代码或重新部署即可生效（缓存 TTL 最长 5 分钟）。

## 1. 运费与免邮政策（Admin API `deliveryProfiles`）

- **数据源**：`GET /api/shopify/shipping-policy?country=<ISO2>` 通过 Shopify Admin API 读取店铺默认 `deliveryProfiles`（服务端缓存 5 分钟），由 `services/adapters/shopify-shipping-policy.adapter.ts` 归约为 `ShippingPolicy`。
- **归约规则**：
  - 对应国家存在无门槛 `$0` 配送（例如美国包邮）：归约为 `mode: 'fixed', fixedFeeCents: 0`，购物车直接展示 `Free` / `Free shipping`。
  - 存在基础固定运费 + 按订单金额满额免邮条件：自动提取基础运费与 `freeShipping.thresholdCents`，驱动购物车预计运费与免邮进度条；达到门槛后预计运费自动归零。
  - 存在自定义商品运费方案、多发货地冲突、按重量分段或承运商实时算价：自动降级为已实现的 `dynamic` 地址询价或 `checkout`（结账时计算），避免展示错误运费。
  - 权限未生效或 Admin API 临时不可用：安全回退至环境变量兜底配置，并返回 `Cache-Control: no-store`，审批生效后无需等待缓存过期。
- **Shopify App 权限**：
  - `shopify/newsletter/shopify.app.toml` 已新增 `read_shipping`，并通过 Shopify CLI 发布版本 `ozero-8`。
  - **店主确认步骤**：在 Shopify Admin → **Settings → Apps and sales channels → OZERO** 批准新请求的 `read_shipping` 权限后，`/api/shopify/shipping-policy` 会立即返回 `source: "shopify"`。

## 2. 顶栏主导航（Shopify `main-menu`）

- `composables/useSiteChrome.ts` 不再使用 `config/header-navigation.ts` 覆盖 Shopify 返回的菜单，直接读取 Shopify **Content → Menus → Main menu**（仅在 Shopify 菜单为空或接口异常时兜底）。
- `components/layout/AppHeader.vue` 保留桌面端三栏居中布局保护：最多展示 6 个一级菜单项（`MAX_DESKTOP_NAV_LINKS = 6`），单行不换行（`whitespace-nowrap`）并自适应间距；移动端抽屉展示全部一级与二级子菜单。

## 3. 合集与博客动态 Sitemap / 路由去硬编码

- `/api/__sitemap__/urls` 按可索引市场分页拉取 Shopify 商品与合集，生成带 `hreflang` 的动态链接（目录快照缓存 5 分钟）。`/api/__sitemap__/blog` 提供启用后的英文 Journal 文章，`BLOG_SITEMAP_EXCLUDES` 控制博客路径在单一 `/sitemap.xml` 中的收录范围。
- 非 mock 模式下，`/collections/[slug]` 以 Shopify 实际存在的集合为准，已删除合集返回 404。`config/storefront-collections.ts` 供本地 mock 模式使用。

## 4. 页脚社媒链接与 Newsletter 欢迎优惠（Metaobjects）

两项能力均并入 `SITE_CHROME_QUERY`（一次 Storefront GraphQL 查询，无额外页面请求）：

- **`social_link`**：控制页脚社媒渠道（`platform`、`label`、`url`、`sort_order`、`enabled`），仅允许安全 `https://` 链接并按平台匹配图标；Shopify 未建条目时兜底到 `config/social-links.ts`。
- **`newsletter_promotion`**：控制欢迎优惠弹窗与服务端订阅打标（`enabled`、`code`、`label`、`terms`、`eyebrow`、`subtitle`、`heading`、`image`）。前端弹窗（`app/app.vue`、`useNewsletterPopup`、`NewsletterPopup.vue`）与服务端订阅接口（`server/api/shopify/newsletter.post.ts`）读取同一 Metaobject，未启用或缺少必填字段时默认关闭。

### 创建 Metaobject 定义

已在正式店铺 `gv1j1n-cf.myshopify.com` 创建完成：

- `social_link`：`gid://shopify/MetaobjectDefinition/44890128519`
- `newsletter_promotion`：`gid://shopify/MetaobjectDefinition/44890194055`

如需在其他环境或新店铺重建，使用仓库脚本：

```bash
# 先预览定义结构（不写入 Shopify）
python scripts/shopify-ops-metaobjects-setup.py --store gv1j1n-cf.myshopify.com

# 授权 store CLI 后执行创建
shopify store auth --store gv1j1n-cf.myshopify.com --scopes write_metaobject_definitions,read_metaobject_definitions
python scripts/shopify-ops-metaobjects-setup.py --store gv1j1n-cf.myshopify.com --apply
```

## 5. 博客接入 Shopify Blog / Articles

- Blog V1 通过 `server/api/blog/`、`services/shopify/blog.ts` 与 `composables/useBlog.ts` 读取 Shopify `journal` 容器。正文 HTML 在服务端经 `sanitize-html` 清洗。
- `BLOG_ENABLED` 已开启，公开入口、英文页面、英文预测搜索与 sitemap 接入 Shopify `journal`。开发环境可通过 `NUXT_PUBLIC_BLOG_PREVIEW=true` 预览关闭状态下的路由及首页文章区。内容配置与验收见 [Blog V1 方案](blog-v1-plan.md)。
