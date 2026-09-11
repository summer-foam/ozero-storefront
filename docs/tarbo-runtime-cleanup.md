# Tarbo runtime 清理

当前 `shopify-headless` 分支以 Shopify 为唯一实时商城后端。评价使用 Judge.me，联系表单使用现有服务端邮件通道。

## 已移除

- `/api/tarbo/**` 代理、`tarbo-proxy` 工具、旧 `createApiClient` 以及 Tarbo Auth/Member/Order/Product/Blog/Analytics wrappers。
- Nuxt 的公开/私有 `apiBase` 配置与环境模板里的 `NUXT_PUBLIC_API_BASE`、`NUXT_API_BASE`。旧本机环境文件中即使仍有这两个变量，也不再被本项目读取。
- 全站 analytics 的 Tarbo 日志上传 sink；`ozero:track` 浏览器事件总线保留。
- 旧账户 cookie store、`useAuth` / `useAccount` / `useOrderDetail`、旧密码表单和已无页面使用的账户/订单组件。
- `/api/mock/**` 旧账户服务、旧账户适配器/类型及对应测试；Tarbo 默认 MSW handlers 和 HTTP 契约测试。

## 保留的行为

- 商品、分类、搜索、购物车、评价的本地预览 helpers 移入 `services/mock/*-api.mock.ts`，仅返回 fixtures，没有 HTTP 分支。相关旧字段适配器用于映射这些静态数据。
- `NUXT_PUBLIC_USE_MOCK=false` 使用 Shopify/Judge.me。开发、生产模板均显式设置为 false；未设置时继续保持既有本地预览默认值 true。
- 登录/注册始终使用现有 Shopify 登录流程。预览模式不再模拟旧账户，Wishlist 显示空态，预览购物车不能结账。
- 首页、导航等已有本地内容 fallback 保留，不访问 Tarbo。
- `/checkout` 和历史订单链接的安全跳转保留；旧支付创建/状态接口继续返回 410，避免历史入口模拟支付成功。
- MSW 仍以 `onUnhandledRequest: 'error'` 启动，当前 HTTP 测试自行注册精确请求 handlers。

## 文档和维护

历史 API 索引、schema、迁移记录保留供追溯，不代表当前运行时依赖。旧账户、PDP 接入和 MSW 文档已标记为历史资料。当前开发入口以 README、Shopify 配置和本说明为准。

新增实时接口通过 Nuxt 同源路由调用 Shopify 或明确配置的服务端 provider；不要恢复 Tarbo runtime、旧 token 注入或代理。预览服务只处理静态数据。

## 验证

- `pnpm test --maxWorkers=4`：171 个测试文件、952 项测试通过。默认并发首次运行出现 3 个启动/组件超时及 1 个后续 mock 调用残留；单独重跑登录测试通过，降低并发后全量通过，无需修改超时阈值。
- 源码与三份环境模板：无 Tarbo URL、旧 API client、旧账户 token 或 mock API 入口；所有本地字面量导入目标均存在。
- `git diff --check`：通过。
- `pnpm build:dev`：通过。客户端、SSR 和 Nitro 产物成功生成；检查 294 个产物 JS/MJS 文件，未发现 Tarbo URL、旧 client/token 或 mock API 入口。构建仍提示大体积 chunk 和依赖导出映射弃用警告。
