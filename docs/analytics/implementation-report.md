# GA4 + Google Ads 店面实施记录

日期：2026-09-11。用户回复 BEGIN 后完成本地实现；保留当前 `shopify-headless` 工作区的既有未提交迁移，没有提交、推送、部署或发布 Google 容器。

## 已实现

- 按 Nuxt 应用实例创建 analytics runtime/registry，无 SSR 共享事件队列。配置、精确主机、test/production、mock、debug、官方商品 ID 契约开关逐级门控；所有默认关闭。
- Shopify 官方 Customer Privacy controller、初始允许状态、同意更新、EN/JA 页脚 Cookie settings。有限加载/初始化超时、重试和异步销毁保护。
- 脱敏后的页面/列表/PDP/搜索、newsletter 六事件，以及后端确认购物车差量、页面/抽屉视图、结账跳转诊断；Nuxt 禁发购买和结账阶段官方事件。
- GTM 手动单次加载、consent 更新先于目的地初始化与业务队列；GTM namespace 每次清空，异常隔离不影响商务动作。
- 可操作的 [GTM/GA4/Ads 后台步骤](google-tag-manager.md)、[同意模板](google-tag-manager-consent.md)、[事件目录](event-catalog.md)、[验收矩阵](verification.md)与[监控/回滚说明](operations.md)。README 与 newsletter 文档同步更新。

## 验证记录

| 检查 | 结果 |
|---|---|
| 完整 Vitest | **187 个文件、1055 项通过，exit 0，无未处理异常**；`node node_modules/vitest/vitest.mjs run --maxWorkers=4` |
| 新增/修改生产文件 ESLint | 目标范围通过；购物车、隐私 controller/button 与核心 runtime/plugin 分别检查 |
| 差异空白检查 | `git diff --check` 通过 |
| 英日隐私文案 | 两个 locale 的 Cookie settings/error 键完整；组件测试通过 |
| Nuxt typecheck | 未全通过：仅 `composables/useMerchantRequests.ts:28` 原有泛型 `$fetch` TS2322；该文件无本次改动 |
| 全局 i18n:check | 未通过：原有 `commerce.search.resultCount` 英文三种复数分支重复 `{count}`，日文只有一次，检查器报 interpolation mismatch；EN/JA commerce 文件均无本次改动 |
| build:dev | **通过，exit 0**；`pnpm build:dev`，进程内设置 `NUXT_DISABLE_REMOTE_FONT_PROVIDERS=true` |
| 本地构建浏览器 smoke | **disabled / stub 两组通过，无页面异常**；disabled 的 GTM 请求为 0，stub 仅加载 1 次；外部请求被拦截，不作为 G2 证据 |

独立代码审查已解决的重要项：query-only navigation 不触发 Suspense finish、撤回后购物车排队视图被本地标记永久抑制、registry 接线方法名、HTTP 预览缺少 randomUUID 的兼容性；另修复隐私弹窗销毁竞态和 consent DLV 文档路径。上述场景都有回归测试或对应检查。最终审查无未解决的 Critical/Important 本地代码问题。

测试先观察预期失败再修正，未以空测试替代实现。原有测试中的市场 mock 字段不完整曾触发插件异常，插件已提供缺失 locale/country 的保守默认值；最终整仓测试无此异常。初次开发服务器浏览器侦察受到并行 Nuxt prepare 的 Vite 入口切换影响，因此不计作成功浏览器验收；最终仅记录稳定构建产物的结果。

## 实施选择与明确限制

列表曝光以单商品事件发送（始终小于计划的 20-item 上限），未引入第二层微批队列；语义列表去重跨追加页保留，换路由/筛选视图重新计数。代价是曝光事件请求数可能高于批量发送，后续可在真实网络量基础上优化。

测试 `item_id` 为 Product GID 数字字符串，`item_variant` 为已知 Variant 数字字符串；此格式尚未被官方应用样本证实。生产电商受 `ITEM_CONTRACT_VERIFIED=false` 阻止。官方样本若不同，须修改 adapter/稳定模型及 fixture，不能仅打开开关。动态 Ads feed 参数尚未启用。

本期没有服务器 purchase/refund 回传，不把浏览器统计当作财务账本。跨域没有自行拼装 linker 或复制 click ID：异步 checkout 导航的真实 cid/sid/source 连续性仍需验证，失败时保持 G3 未通过。

## 接下来需要外部配置

1. 已收到 `GTM-NC2VH8NF`、`G-91VYTDNK7B`，按测试流程配置；仍需在 GTM 配置事件与 consent 模板，并核对标签目的地和发布状态。
2. 在 Shopify Google & YouTube 完成 GA4/Ads 账号与 conversion events 连接；选择唯一的 Ads Primary purchase，核对其他默认转化目标。
3. 提供 Headless **public** Storefront token 与实际域名，完成官方隐私 banner 配置。不得使用现有服务端 private token。
4. 绑定并核实 canonical `ozero.com` 与实际 Shopify checkout hostname，并确认 `www.ozero.com` 仅重定向到 apex；执行 G2/G3 真正的 Google 请求、订单唯一性、金额、同意和归因验收。
5. 记录部署/GTM 发布版本与负责人，完成 G4 发布监控后，才能称全链路已上线。

后续配置更新：用户已提供 GTM/GA4 ID。本地 `.env.development` 的 GTM ID 已核对，启用 test、localhost、debug=true，item contract=false；三个 Shopify 隐私配置项为空，GTM 仍不会加载。GA4 ID 记录于后台配置文档，需在 GTM 和 Shopify 中设置。此更新未修改实际生产环境或默认关闭的示例文件；仍无真实 purchase 样本或正式域名验收结果，也未执行 Google 后台写入。

## 2026-09-22 生产审计与补齐

- 线上浏览器、请求、`dataLayer`、Tag Assistant、GA4 和 GTM 后台证据已记录在 [部署审计](deployment-audit-2026-09-22.md)。
- 站内结账事件已由自定义 `checkout_redirect` 改为 GA4 标准 `begin_checkout`；`purchase` 仍禁止从 Nuxt 发送。
- GA4 Enhanced Measurement 已关闭站内搜索、表单互动和浏览器历史变更自动 page view。
- 生产共享环境的启用开关、环境和允许域名已修正，但要等下一次 release 才会进入容器；GTM 工作区仍未发布。
- Google Ads 当前无可用项目，Ads 侧配置和服务端转化继续受外部前置条件阻塞。
- 验证通过：完整 Vitest 283 个文件、1945 项；`NUXT_PUBLIC_SITE_URL=https://ozero.com` 下 `pnpm build:dev` 成功。
- 生产 release `1ef9c910417c0642781f59da8ce9e7f4eee3489e-35711639939-1` 已上线；相同 Consent Mode 状态在 transport 边界去重，真实权限变化仍继续上报。
- GTM 已发布版本 2 `2026-09-22 GA4 consent + pageview`。Tag Assistant 验证 Consent Default/Update 各 1 次、SPA page_view 2 次、控制台 0 错误；GA4 Realtime 显示主页与 PDP 各 1 次浏览。
- 无 Preview 的全新浏览器验证确认：同意前 Google 请求为 0；同意后 `gtm.js` / `gtag.js` 为 200，GA4 主页与 PDP page_view 均返回 204；电商事件因 `itemContractVerified=false` 继续不发送。
