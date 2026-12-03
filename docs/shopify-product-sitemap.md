# Shopify 商品 Sitemap

商品页继续由 Nuxt 提供，商品 Sitemap 数据源改为 Shopify Storefront API。入口是当前站点的 `/sitemap.xml`，直接返回包含各语言 URL 的单个 XML；`/api/__sitemap__/urls` 是内部使用的 JSON 商品源，不是提交给搜索引擎的 XML 地址。

`/api/__sitemap__/urls` 提供商品与合集。Blog V1 启用时，`/api/__sitemap__/blog` 单独提供英文 `journal` 文章。文章源关闭时返回空数组，启用时保留 `_i18nTransform: false`，防止自动生成日语或韩语文章 URL。

`sitemap.sitemaps=false` 关闭自动语言分图，继续保留 i18n URL 和 hreflang 生成及现有排除规则。这样 `/sitemap.xml` 直接返回 `urlset`，避免 `nuxt-ai-ready` 的 Nitro 内部抓取将跳转到 `/sitemap_index.xml` 的响应当成 XML，误报 `XML does not contain a valid urlset element` 和 `Sitemap not found`。修改配置后需要重启开发服务或重新构建部署。

## 数据与链接

- `NUXT_PUBLIC_USE_MOCK=false` 时读取真实 Shopify；mock 模式保留本地完整商品目录并展开已启用的语言版本。
- 复用 `config/storefront-markets.ts`：英文使用 US / EN，日文使用 JP / JA。每个市场通过 `@inContext` 独立读取，收录该 Storefront token 对应销售渠道和市场公开的商品。
- 每页最多 250 条，仅请求 `id`、`handle`、`updatedAt` 和分页信息。一直读取至 `hasNextPage=false`，按商品 ID 去重；游标缺失、重复或响应连接不完整会使此次读取失败。
- 链接是 `/product/{handle}` 与 `/ja/product/{handle}`，由 Nuxt Sitemap 补全当前站点域名。不会使用 Shopify 的 `onlineStoreUrl` 或 `myshopify.com/products/...`。
- 通过 adapter 将 `handle` 转为 `slug`、`updatedAt` 转为 ISO `lastmod`。无法被当前商品 API 接受的 handle 被过滤；无效日期省略，不伪造更新时间。
- 使用商品 ID 关联不同语言的 handle，只为实际返回的语言版本输出 hreflang。英文存在时提供 `x-default`。不会将英文专属商品自动展开到日文市场。
- 缺货商品仍可拥有有效 PDP，因此不按 `availableForSale` 过滤。草稿、下架或未发布到相应渠道/市场的商品由 Storefront API 排除。

## 配置

沿用已有服务端配置，无新增凭证：

| 变量 | 用途 |
| --- | --- |
| `NUXT_PUBLIC_USE_MOCK=false` | 启用 Shopify 数据 |
| `NUXT_SHOPIFY_STORE_DOMAIN` | 现有 Shopify 店铺域名 |
| `NUXT_SHOPIFY_STOREFRONT_PRIVATE_TOKEN` | 服务端私有 Storefront token |
| `NUXT_SHOPIFY_STOREFRONT_API_VERSION` | 与现有目录接口一致的版本，当前默认 `2026-07` |
| `NUXT_PUBLIC_SITE_URL` | Nuxt 站点正式域名，决定 XML 的绝对链接 |

token 需要商品读取权限，商品需要发布到对应的 Headless 渠道及市场。日文站点能浏览商品，与当前日文结账关闭的设置独立。

## 缓存和失败行为

- Nitro 对全部启用市场的完整商品快照缓存 300 秒，缓存键由服务端配置散列生成；不使用过期后台刷新（`swr: false`）。失败不保存为成功快照。
- Nuxt Sitemap 还具有独立 XML 缓存，沿用模块默认 10 分钟；正常情况下后台发布或修改可能需要两个缓存窗口（约 15 分钟）才反映到 XML。
- 单次 Shopify 请求超时 15 秒，网络/HTTP 错误最多重试 1 次；Sitemap 源请求超时提高为 60 秒，允许冷缓存时分页读取。
- 缺失店铺/token：JSON 源返回 503。Shopify 错误、超时、分页错误：返回 502，使用通用错误消息，不向调用者暴露上游细节。
- 真实空目录返回 `[]`。任何失败、空目录都不会改用 mock 商品，也不会返回已读取的部分商品。
- 当前 Nuxt Sitemap 模块在源失败时会记录错误并可能生成仅含其它来源的 XML，且将该源标记为失败以防缓存失败结果。因此排查时也要检查 JSON 源和服务器日志，不能仅凭 XML HTTP 200 判断商品源健康。

## 文件与验证

| 文件 | 职责 |
| --- | --- |
| `server/api/__sitemap__/urls.ts` | 模式切换、服务端客户端、缓存和错误响应 |
| `services/shopify/sitemap.ts` | 轻量 GraphQL 查询、分页、市场链接和 hreflang |
| `services/adapters/shopify-sitemap.adapter.ts` | Shopify 字段归一化及有效性检查 |
| `types/sitemap.ts` | 稳定商品 Sitemap 类型 |
| `test/unit/server/product-sitemap.test.ts` | 从源路由至真实客户端/adapter 的契约测试，仅替换网络和 Nitro 运行时 |
| `scripts/shopify-sitemap-smoke.mjs` | 只读比较真实目录、XML、hreflang 和抽样 PDP canonical |

运行：

```bash
pnpm test test/unit/server/product-sitemap.test.ts
pnpm test
pnpm build:dev
```

检查 `/api/__sitemap__/urls` 返回 Shopify handle 和更新时间，确认 `/sitemap.xml` 无重定向并返回 `urlset`，商品绝对链接使用 Nuxt 域名、无重复、hreflang 指向对应语言。请求 `/llms.txt` 应包含公开站点链接，且不触发 Sitemap 解析警告。抽样打开英日 PDP，核对 HTTP 200 与 canonical。mock 模式应无需 Shopify 凭证即可生成商品链接。

真实模式服务启动后可运行 `node scripts/shopify-sitemap-smoke.mjs`，默认访问 `http://localhost:3000`；其它地址通过环境变量 `SITEMAP_SMOKE_BASE_URL` 指定。该脚本仅执行 GET，每次读取 2 件商品以核验目录分页结果，不修改 Shopify 数据。

2026-09-09 验证：11 项 Sitemap 契约测试通过；全量 135 个测试文件 / 649 项测试通过；`pnpm build:dev`、服务端 TypeScript 检查及改动文件 ESLint 通过。使用构建产物连接开发配置中的真实 Shopify，US / JP 各 48 件商品，分别通过 24 页目录查询比对，共 96 条商品 URL、2 个语言 XML；`lastmod`、hreflang、抽样英日 PDP HTTP 200 与 canonical 均通过。GraphQL 查询通过 Shopify schema 校验。

官方参考：[Shopify 市场与发布上下文](https://shopify.dev/docs/api/storefront/2026-07/queries/product)、[Product 字段](https://shopify.dev/docs/api/storefront/2026-07/objects/Product)。

同次验证也用构建产物切换 mock 模式，确认 48 件本地商品正确展开为英日共 96 条 XML 链接。
