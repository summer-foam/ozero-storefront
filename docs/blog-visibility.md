# Blog 暂时隐藏

通过 `config/blog.ts` 的 `BLOG_ENABLED = false` 暂时关闭博客，保留页面、组件、适配器及内容代码，方便后续恢复。

## 当前行为

- 首页不渲染 Stories & Guides 文章区。
- PDP 不渲染 The OZERO Standard / Read the Story 图文区。该区块原来链接 `/about`，此次按需求一并隐藏；About 页面仍可正常访问。
- 顶部导航（桌面和移动端）、嵌套子菜单、页脚及公告过滤博客链接；博客专用公告和过滤后为空的页脚分组不展示。Shopify 数据、本地预览和请求失败时的备用数据均适用。
- `/blog`、`/blog/**` 及对应多语言路径直接访问或客户端导航返回 404；同样拦截 Shopify 风格 `/blogs/**`。
- sitemap 排除上述博客路径。
- 当前搜索界面本来只显示商品，不展示博客结果。

## 实现与恢复

`config/blog.ts` 提供统一开关、URL 判断及 sitemap 排除规则。`utils/blog-visibility.ts` 在 `useSiteChrome` 选择实时或备用数据之后过滤导航和公告；`app/middleware/blog.global.ts` 处理服务端渲染和客户端导航。

恢复时将 `BLOG_ENABLED` 改为 `true` 并重新构建部署，即可恢复入口、首页与 PDP 区块、路由访问以及 sitemap 收录。恢复前应先完善博客内容：当前首页文章是示例数据，博客页面仍是占位实现。

## 验证

- `pnpm test test/unit/config/blog.test.ts test/unit/composables/useSiteChrome.test.ts`
- `pnpm build:dev`
- 检查首页、PDP、桌面和移动端菜单以及页脚无博客入口。
- 请求 `/blog`、`/blog/example`、`/ja/blog`、`/ja/blog/example` 确认返回 404；确认正常商品页仍能访问。

### 本次验证记录

- 相关测试 2 个文件、6 项全部通过，覆盖 URL 判断、嵌套导航、Shopify 菜单及请求失败后的备用菜单。
- `pnpm build:dev` 通过。
- 使用构建产物和本地预览数据进行 HTTP / SSR 检查：7 个博客路径返回 404；英日文首页和 `thermal-pro-gloves` 商品页均返回 200，渲染 HTML 中无博客链接，PDP 无目标故事区块。
- 英日文两份 XML sitemap 均不包含博客路径。
- 本次未进行真实 Shopify 后台数据和浏览器端点击交互验证；Shopify 菜单过滤由上述集成测试覆盖。
