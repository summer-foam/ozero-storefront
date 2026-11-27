# Help & Support 帮助中心（`/help`）

`/help`（含本地化路径 `/ja/help`、`/ko/help`）为 OZERO 独立站帮助中心聚合页，串联全站已上线的自助服务、Shopify FAQ、尺码指南、商店政策与人工客服入口。

## 页面结构与路由串联

1. **顶部 Hero 与快捷自助入口（`HelpLinkGrid` `variant="hero"`）**
   - 面包屑：`Home → Help & Support`（由 `Breadcrumb` 组件渲染）。
   - 移动端 1 列、平板 2 列、桌面 4 列响应式卡片网格，全部使用 `<NuxtLinkLocale>`：
     - `/orders/track` — 游客/订单追踪
     - `/account/orders` — 账户订单与退换
     - `/size-guide` — 手套尺码指南
     - `/contact` — 联系客服
2. **热门帮助主题 / FAQ 预览（`HelpFaqPreview`）**
   - 页面顶层调用 `await useSupportContent('faq')`，复用 Shopify `faq_category` / `faq_item` Metaobjects，不新增后端接口。
   - 展示每个分类的标题、简介、问题数量、前 3 个代表问题及直达 `/faq#<category.slug>` 的链接，并提供「查看全部 FAQ（`/faq`）」入口。
   - 加载中、请求失败（支持 `@retry="refresh()"`）与空数据状态统一由 `ContentStatus` 渲染；Shopify FAQ 异常或为空时清空旧分类卡片并保留页面其余静态自助入口与政策导航完整可用。
3. **商店政策汇总（`HelpLinkGrid` `variant="policy"`）**
   - 链接至 4 个已接入 Shopify 政策的页面：`/policies/shipping`、`/policies/returns`、`/policies/privacy`、`/policies/terms`。
4. **底部人工客服 CTA**
   - 引导用户前往 `/contact` 提交订单号、商品信息或咨询内容。

## 组件、类型与 i18n

- **页面**：`app/pages/help.vue`
- **纯展示子组件**：
  - `components/help/HelpLinkGrid.vue`（纯 props 驱动，复用 Hero 自助卡片与商店政策卡片网格）
  - `components/help/HelpFaqPreview.vue`（纯 props 驱动，渲染 FAQ 分类预览与 `ContentStatus` 降级）
- **稳定类型**：`types/support.ts` 中的 `HelpLinkItem`、`FAQCategory`
- **多语言词典**：`i18n/locales/{en,ja,ko}/content.json` 中的 `content.help` 命名空间（三语键集合一致，已移除原 `copy.json` 中的占位键 `helpCenterIsComingSoon_138q33v`）。

## SEO 与运行时约束

- `useRuntimeConfig()` 在 `<script setup>` 顶层同步读取 `siteUrl`，避免在 `computed()` 或异步回调内调用引发 SSR `[nuxt] instance unavailable`。
- 已移除原占位页的 `robots: 'noindex, nofollow'`，英文主站 `/help` 可正常收录；`/ja/help`、`/ko/help` 由 `nuxt.config.ts` 的全局 `routeRules` 控制索引策略。
- 配置响应式 `useSeoMeta`（`title`、`description`、`ogTitle`、`ogDescription`、`ogUrl`、`ogType: 'website'`）及 `useHead`（`canonical` 与 `buildBreadcrumbSchema` JSON-LD，序列化时转义 `<` 为 `\u003c`）。

## 验证命令

```bash
pnpm test test/unit/pages/help.test.ts
pnpm eslint app/pages/help.vue components/help/HelpLinkGrid.vue components/help/HelpFaqPreview.vue types/support.ts test/unit/pages/help.test.ts
pnpm typecheck
pnpm test --maxWorkers=4
$env:NUXT_PUBLIC_SITE_URL='https://ozero.com'; pnpm build:dev
```
