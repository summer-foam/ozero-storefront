# Blog 发布与撤稿

Blog 已开启（`config/blog.ts` 中 `BLOG_ENABLED = true`），内容来自 Shopify `journal`。正式站点随构建部署生效。

## 当前行为

- 首页完成 hydration 后加载 Stories & Guides 的最新 3 篇文章。导航、页脚与公告可展示已配置的博客入口。
- `/blog` 和 `/blog/{slug}` 提供英文 SSR，带 `Cache-Control: private, no-store`。`/ja/blog` 与 `/ko/blog` 提供英文阅读入口，响应带 `X-Robots-Tag: noindex, follow`。
- `/blogs/journal/{slug}` 重定向到 `/blog/{slug}`。`/sitemap.xml` 包含英文列表和已发布文章，排除日文、韩文及 Shopify 原生博客路径。预测搜索在英语请求中可显示 `journal` 文章。

## 撤稿与缓存

在 Shopify 后台隐藏文章后，检查 `/api/blog`、对应详情及 `/api/__sitemap__/blog`。这些端点带 `Cache-Control: no-store`，每次请求重新读取 Storefront。2026-12-03 两次撤稿中，一次在 Admin 确认后约 1.04 秒即从 Sitemap 源消失，另一次在约 1.38 秒时仍可见。撤稿时效取决于 Shopify 将 Admin 更新同步到 Storefront。

聚合 `/sitemap.xml` 有 600 秒缓存，生产构建实测响应头为 `public, max-age=600, s-maxage=600, stale-while-revalidate=3600`。预热的聚合 XML 可以继续显示已撤稿 URL。这与 Blog API 的 `no-store` 是两套时效，搜索引擎更新还取决于后续抓取。见 [阶段 3A 验收记录](blog-v1-plan.md)。

## 紧急关闭

将 `config/blog.ts` 的 `BLOG_ENABLED` 改回 `false`，重新构建并按现有发布流程部署。验证首页、桌面与移动菜单、页脚和预测搜索中的入口消失，Blog 页面与 API 返回 404，`/api/__sitemap__/blog` 为空。随后检查公开 Sitemap 的缓存更新。单篇撤稿可直接在 Shopify 后台完成。

紧急关闭时，`NUXT_PUBLIC_BLOG_PREVIEW=true` 仍可在 Nuxt dev 模式访问开发中的 Blog 页面和 API，生产构建以正式开关为准。开关两态由 `test/unit/config/blog.test.ts` 与 `test/unit/server/blog-routes.test.ts` 覆盖。
