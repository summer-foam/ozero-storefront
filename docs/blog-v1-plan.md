# Blog V1：Shopify Blog + Nuxt

V1 代码与本地验证已完成。2026-10-26 已在 Shopify 初始化 `journal` 容器、`custom.related_products` 定义及英文草稿。待配置 Nuxt Storefront 凭据、审核并发布真实文章、完成真实联调后再开启 Blog。`BLOG_ENABLED` 保持 `false`。本轮交付仅限本地提交，未推送或部署。

## 已确定的实施取舍

- 视觉方向以 Bellroy 的简洁编辑排版为参考，适配 OZERO 现有字体与黑白橙品牌。采用适合少量常青文章的轻量 Journal，不要求高频更新或大型专题运营；优先维护选购、使用场景及护理短文。
- 列表以图片和标题为核心，桌面两列、手机一列，分类入口保持低调。不能根据单页文章数推断全库规模或隐藏分类；详情突出阅读层次，文末商品推荐保持克制。

- 内容接口与 Blog HTML 使用 no-store，首版不引入多层缓存；上游撤稿后下一次请求重新读取。首页文章区在 hydration 后独立加载，不延迟商品首屏 SSR，也不把文章摘要存入首页 HTML 缓存。sitemap 聚合缓存需在正式开启前核验。
- 开发预览通过 `NUXT_PUBLIC_BLOG_PREVIEW=true` 且 Nuxt dev 模式启用；该变量在生产构建中不能绕过正式开关。它只开放路由，不生成或发布文章，不绕过 Shopify 凭据。
- `NUXT_BLOG_HANDLE` 默认 `journal`。已有同源 API 与私有 Storefront token 配置继续复用。
- V1 图像来源限定 Shopify CDN。运营将图片上传 Shopify Files，再在正文引用；外部图片不进入优化代理。
- 正式 Blog 恢复时，不应连带恢复 PDP 上原有的通用 About 宣传带；商品相关阅读后续另行按真实文章关联接入。

## 编辑与上线前检查

1. 在 Shopify 确认目标 Blog 容器 handle，Storefront 应用具有 `unauthenticated_read_content` 权限；使用现有 API 版本 2026-07。
2. 维护单一主栏目标签；正文包含有意义文字，发布日期正确，封面和正文图片均为已上传的 Shopify 图片。
3. 若使用关联商品，在 Article 定义 `custom.related_products` 商品引用列表，并允许 Storefront 读取；不填写时正文正常显示。
4. 不向文章添加 VIP 私有商品；商品引用还需在服务端过滤私有商品及失效引用。
5. 开发环境读取现有已发布文章，验证列表、详情和关联商品。草稿与未来发布文章必须在 API、页面和 sitemap 中不可见。
6. 首批内容由运营审核，不能用开发 fixture 或示例性能宣称替代真实文章。
7. 只有真实接口与内容验收完成后，修改 `config/blog.ts` 的正式开关并按现有部署流程发布。本轮仅本地提交，不推送、不部署。

关联商品定义：`ownerType=ARTICLE`、`namespace=custom`、`key=related_products`、`type=list.product_reference`、`access.storefront=PUBLIC_READ`。使用单值 product_reference 与当前 references 查询不兼容。

官方文档确认 Blog.articles 支持 query/tag 和 PUBLISHED_AT 倒序。文章隐藏在 Online Store 的行为有官方说明，但 Storefront 查询对草稿/已发布后隐藏的具体返回仍需要店铺测试；当前不能仅凭 publishedAt 声称已验证所有撤稿情形。

## 目标与范围

运营通过 Shopify Content → Blog posts 编辑、保存草稿、发布和撤稿。Nuxt 提供 SSR 列表、详情、目录、关联商品、相关文章及首页入口。沿用现有字体、配色、导航、商品详情和隐私同意机制。

V1 先发布英文。日、韩文界面提供明确的英文阅读入口，不把英文正文伪装成译文；维持现有市场 noindex。翻译发布、全文搜索、评论、收藏、复杂审批、草稿预览、即时 webhook 失效属于后续版本。

## 内容契约

- 单一 Blog 容器 `journal`，handle 可通过服务端配置调整。
- 文章 URL `/blog/{handle}`；Shopify 原生文章地址仅映射已配置容器。
- 栏目标签 `category:buying-guides`、`category:care`、`category:stories`；缺失归入 Stories。栏目参数受控；多标签按 Buying Guides → Care → Stories 优先。上游 Stories 查询排除另外两类，避免默认归类文章在筛选时消失。
- 摘要、封面、作者、发布日期、SEO 使用原生字段。不得查询不存在的 Article.updatedAt；没有可信修订日期时省略 dateModified。
- `custom.related_products` 商品引用列表在接口和 adapter 中最多保留四件，详情页按原顺序展示前三件。引用不可读或失效时省略，不阻断正文。
- 首页最新三篇有效文章，不另设精选排序配置。
- 上线必须有真实文章；fixture 不进入实时数据源、生产 sitemap 或失败回退。

## 数据链路

Storefront API（2026-07）→ Shopify service → adapter → Nuxt Blog API → BlogProvider → composable → page/component。

列表每页 9 篇，游标上一页/下一页，直接分页访问也 SSR。筛选改变时重置游标；禁止 before/after 同时使用，限制参数长度。返回稳定摘要和 pageInfo，组件不接触 Shopify 原始字段。

## 正文与链接

服务端 sanitize-html 白名单清洗，parse5 转成稳定节点。Vue 递归渲染，图片使用 NuxtImg；禁止脚本、iframe、事件属性、任意样式和危险 URL。目录生成唯一锚点，表格支持横向滚动。映射本站与配置 Shopify 域名里的商品/文章链接，外部 HTTPS 链接保留。

## 发布与故障

- 正式开关保持关闭，真实数据和验收完成后再开启；本地预览只能显式配置，线上 query 无法绕过开关。
- 草稿、未来发布日期、空正文、不属于目标 Blog 的内容不展示；Storefront 发布行为须真实核验。
- 400 非法参数；404 不存在/未发布；502 上游失败；503 配置缺失。失败不能伪装成空列表。
- 首版采用单层短缓存或 no-store，明确撤稿时效，避免多层 TTL 叠加。内容发布不需要重新构建，开关变更需要构建。
- 首页 Blog 故障不影响商品区域；文章页有明确错误状态。
- 列表与详情主查询超时 10 秒，关联商品独立查询超时 5 秒；关联查询失败记录固定告警并降级为空推荐。单篇正文解析前限制 1 MiB UTF-8，超限返回上游异常，不返回 404。此限制不等价于网络响应体总量限制。

## SEO 与分析

SSR 正文、title/description/canonical、封面 OG、BlogPosting、BreadcrumbList。分页 canonical 保留游标；筛选页 noindex。sitemap 只收录英文有效文章，遍历游标并防循环。不能使用 Shopify onlineStoreUrl 作为本站 canonical。

统计遵循既有 Cookie 同意机制，不新增绕过同意的脚本；第一版不承诺成交归因。事件为 `view_article`、`select_article_product`、`select_related_article`，GTM 名称加 `ozero_` 前缀；只发送受控文章 slug/id/category、商品 ID 和相关文章 slug，不发送正文。阅读曝光按导航和文章去重；拒绝分析同意时不追补点击。

## 开发验证方式

设置现有 Shopify 环境变量、`NUXT_BLOG_HANDLE=journal`、`NUXT_PUBLIC_BLOG_PREVIEW=true` 后运行 `pnpm dev`。无凭据时 Blog API 应返回 503，而不是示例文章。

浏览器隔离验收：`uv run --with playwright python scripts/blog-browser-check.py --base http://localhost:3010`。脚本在浏览器中拦截 Blog API，覆盖分页、分类、详情、语言入口、失败重试和三种屏宽；fixture 仅存在脚本中。`--http-state unconfigured` 额外验证真实 HTTP 缺配置状态，`--http-state disabled` 验证关闭状态。这些测试不能替代 Shopify 联调或成功正文的真实 SSR 验证。

开发服务器与生产构建不要同时运行在此工作目录，以避免共享 Nuxt 生成文件竞争。无 `.env.development` 的离线构建应显式设置既有 `NUXT_DISABLE_REMOTE_FONT_PROVIDERS=true`，避免远程字体元数据请求拖慢验证。

## 验收门槛

1. Adapter/service/API 回归覆盖恶意正文、重复标题、链接映射、未来文章、空正文、分页、上游异常与关闭状态。
2. 列表→筛选→分页→详情→商品；刷新、返回结果一致。
3. 检查 SSR/SEO、HTTP 状态、语言入口、sitemap 和开关。
4. 桌面、平板、手机检查长标题、目录、图片、表格、键盘焦点和空态。
5. 相关 Vitest、lint、typecheck、i18n 检查、build:dev；记录实际结果与环境阻塞。
6. 真实 Shopify 读取验证和内容审核完成后才正式开启；不得将 mock 通过描述为真实联调通过。

## 实施验证记录

### Shopify 只读检查（2026-10-26）

使用 Shopify CLI 4.9.4、Admin API 2026-07 验证 `shop.ozero.com` 对应 `gv1j1n-cf.myshopify.com`，店铺名称 OZERO。补充授权后确认当前 CLI 安装具有 `read_content` 与 `read_products`，Blog 查询成功。

- 全部 Blog 查询仅返回一个容器，标题和 handle 均为 `新闻`。分页确认当时没有 `journal` 或其他容器。
- `新闻` 容器没有文章，分页未返回其他结果。ARTICLE 类型 metafield definitions 为空，当时尚无 `custom.related_products` 定义。
- 此次查询仅做只读检查。缺失的容器、字段定义和英文草稿在随后的授权初始化中补齐。

### Shopify 授权初始化（2026-10-26）

- 创建 `OZERO Journal` / `journal`，ID `gid://shopify/Blog/100364320903`。
- 创建 ARTICLE `custom.related_products`，类型 `list.product_reference`、Storefront `PUBLIC_READ`，定义 ID `gid://shopify/MetafieldDefinition/525902512263`。
- 创建英文草稿 `How to choose your glove size`，handle `how-to-choose-your-glove-size`，ID `gid://shopify/Article/563913228423`。Admin API 重新读取确认 `isPublished=false`。没有封面或商品引用，内容待运营审核。
- 三次写入均返回空 userErrors。操作文件位于 `scripts/shopify/blog/`，执行前先查询避免重复创建。
- 无 token 直连真实 Storefront 2026-07 查询成功，`blog(handle:"journal")` 返回容器，`articles` 为空，草稿 `articleByHandle` 返回 `null`。由此确认当前草稿在这条访问链路中不可见。

### 待真实联调与发布

1. 配置 Nuxt 服务端的私有 Storefront token，确认 `unauthenticated_read_content` 权限，并用 Nuxt 实际请求验证。
2. 审核并发布真实英文文章，通过 Nuxt 核验列表、SSR 正文、封面与正文图片、关联商品的实际读取。同一链路验证草稿、已发布、定时发布、发布后隐藏及撤稿状态，并检查 API、页面、首页和 sitemap 随状态更新。
3. 核验 sitemap 聚合缓存及撤稿后的移除时效。内容审核与真实联调全部通过后再开启 `BLOG_ENABLED`。

### 轻量 Journal 视觉调整

列表采用浅灰短引言、桌面两列和手机单列的文章网格、方角 3:2 封面与低调文字分类。缺少封面时省略图片框。详情标题与封面分离，正文宽 720px，手机和桌面字号分别为 17px 和 18px，行高 1.8。详情保留折叠目录，文末关联商品按原顺序最多展示三件，相关文章最多三篇，桌面三列。

此前视觉调整的定向 ESLint、typecheck 和 diff 检查通过，正文安全及埋点回归 3 个文件、23 项通过。浏览器交互及 1440/768/390px 检查通过，测试图片截图与证据位于 `C:/Users/Ryo/AppData/Local/Temp/opencode/ozero-blog-browser-nda3xdi8/`。

- 子智能体完成实现与独立审查；审查发现的原始锚点丢失、默认 Stories 筛选遗漏、验收脚本未展开目录均已修复。
- 此前锚点、adapter、service 和 HTTP 路由整合回归通过 6 个文件、42 项，配置及分析事件整合回归通过 9 个文件、88 项。
- 此前使用 3010 端口的开发服务验证了缺少配置的状态。Blog API、详情 API 和 `/blog` 返回 503，`/ja/blog`、`/contact` 返回 200，响应约 0.7–1.7 秒。
- fixture SSR smoke：7/7 通过，覆盖列表、正文、目录、canonical、JSON-LD、404、非法查询 400 和日语 noindex。
- 浏览器完整流程通过：9 篇列表、前后分页、分类清除游标、详情目录、商品链接、错误重试及日/韩英文入口。1440、768、390px 列表和详情图片解码、无横向溢出检查通过，无 page error 或 fixture error。
- 浏览器脚本以 Contact 为客户端导航起点，避免首页 mock 远程图片占用连接影响 Vite 挂载；装饰图通过实际 img 元素检查。没有放宽超时或断言。证据位于 `C:/Users/Ryo/AppData/Local/Temp/opencode/ozero-blog-browser-ttxid5id`（11 张截图、trace.zip、evidence.json）。这不代表真实 Shopify 或图片优化上游验证通过。

成功 SSR 的隔离工具为 `scripts/blog-ssr-smoke.mjs`，上游 fixture 位于 `scripts/testing/blog-shopify-fixture.mjs`。仅测试进程通过 `NODE_OPTIONS=--import=./scripts/testing/blog-shopify-fixture.mjs` 显式加载，并设置虚拟店铺 `blog-fixture.myshopify.com`、测试 token `fixture`、dev preview、useMock 和匹配的 site URL。它只拦截该虚拟 host，其他请求透传；正常运行不得加载此 preload。验证命令：`node scripts/blog-ssr-smoke.mjs --base http://localhost:3010 --site http://localhost:3010`。

### 本地收尾验证

| 检查 | 实测结果 |
| --- | --- |
| `pnpm test` | 通过，298 个文件、2051 个用例。两个 Blog API 均覆盖字符串 `'true'` 在开发环境放行和生产环境拒绝的场景。 |
| `pnpm lint` | 通过，ESLint 未报告问题。 |
| `pnpm typecheck` | 通过。 |
| `pnpm i18n:check` | 失败，退出码 1。报告仅涉及既有 Aramco Korea 邀请页、精品店页及 `VipShell.vue` 的静态文案，Blog 无新增报告。 |
| 设置 `NUXT_DISABLE_REMOTE_FONT_PROVIDERS=true` 后执行 `pnpm build:dev` | 通过，退出码 0。Nitro `node-server` 打包成功，生成 `.output/server/index.mjs`。完整日志为 `C:\Users\Ryo\AppData\Local\Temp\opencode\ozero-blog-final-build.log`。 |
| `git diff --check` | 文档回写后复核通过。 |
| 浏览器、隔离 SSR 与真实 Shopify 联调 | 本次收尾未执行。此前浏览器与隔离 SSR 的结果见上文，真实店铺验收见「待真实联调与发布」。 |

## 运营流程

选择栏目 → 写作/摘要 → 封面及 alt → 关联商品 → SEO/链接检查 → 草稿 → 审核 → 发布 → Nuxt 核验 → sitemap。首期没有 Nuxt 草稿预览，Shopify 主题预览不代表本站排版。

发布后保持 slug 稳定；改名时维护 Nuxt 旧址映射。撤稿检查详情、列表、首页、sitemap 同步移除。

## 参考

- https://shopify.dev/docs/api/storefront/2026-07/objects/Article
- https://help.shopify.com/en/manual/online-store/blogs/writing-blogs/working-with-blog-posts
- https://developers.google.com/search/docs/appearance/structured-data/article
- https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading
