# Google Analytics / Google Ads 部署审计（2026-09-22）

## 最终状态

截至 2026-09-22 22:22（Asia/Shanghai），GA4 基础采集已正式上线：生产 release 为 `1ef9c910417c0642781f59da8ce9e7f4eee3489e-35711639939-1`，GTM `GTM-NC2VH8NF` 已发布版本 2 `2026-09-22 GA4 consent + pageview`。

- [x] GA4 基础采集：同意后加载 GTM/gtag，发送 `page_view`、search 与 Newsletter 事件；GA4 Measurement ID 为 `G-91VYTDNK7B`。
- [ ] Google Ads：当前登录 Google 账号下没有可用 Ads 项目，尚未配置 Ads 关联、转化、再营销、增强型转化或服务端 conversion。
- [~] 标准电商事件：`view_item`、`add_to_cart`、`remove_from_cart`、`view_cart`、`begin_checkout` 的应用接线和 GTM 标签已准备，但生产继续以 `itemContractVerified=false` 阻止；`purchase` 仍由 Shopify 官方结账链路承担，尚未通过真实订单验收。
- [ ] 服务端转化追踪：Meta CAPI / Google Ads server conversion 尚未实现。
- [~] `useAnalytics` 页面接线：PDP、列表、搜索、Cart、Newsletter 和结账跳转已接；购买闭环仍待 Shopify/Google 官方链路与真实订单验收。
- [~] Consent Mode v2：四项 Google consent 与 Shopify Customer Privacy 联动已在 Tag Assistant 验证；同意前不加载 Google，全部同意后四项均为 granted。仅分析、拒绝后重新授权和撤回的完整组合仍建议作为后续回归矩阵保留。

最终无 Preview 的全新浏览器验证结果：

| 阶段 | `ozero_consent_update` | `ozero_page_view` | Google 网络请求 |
|---|---:|---:|---|
| 同意前 | 0 | 0 | 0 |
| 接受全部后 | 1 | 1 | `gtm.js` 200、`gtag/js` 200、GA4 `page_view` 204 |
| SPA 导航至 PDP 后 | 1 | 2 | 第二个 GA4 204 批次包含 `page_view`；GTM 脚本仍仅 1 个 |

Tag Assistant 最终预览找到 `GTM-NC2VH8NF` 和 `G-91VYTDNK7B` 两个 Google 代码；Consent Default / Update 各触发 1 次，GA4 page_view 触发 2 次，控制台 0 错误。PDP 的四项 Consent Mode v2 状态均为页内默认 denied、页内更新 granted、当前 granted，数据层只包含清洗后的页面 URL、标题、referrer、locale 和 country，没有 PII。GA4 Realtime 显示 1 个活跃用户、主页和 PDP 各 1 次浏览、`page_view=2`。

## 初始审计结论（补齐前）

初始检查时，线上 `https://ozero.com` **没有实际启用 Google Analytics 或 Google Ads 数据采集**。上述 GA4 基础链路已在同日后续实施中修复并发布；本节保留当时快照用于追溯。

代码仓库已经具备一套由 Shopify Customer Privacy 驱动、通过 GTM 分发的客户端分析框架，也接入了部分浏览和购物车事件；但生产 runtime 配置关闭、正式域名不在允许名单、电商商品契约未放行，并且 GTM 工作区仍未发布。因此不能把当前状态标记为“GA4 / Google Ads 已接入”。

建议将原检查项修正为：

- [~] GA4 / Google Ads 接入：GA4 数据流和 GTM 容器已创建，代码和 GTM 草稿已准备；线上未加载、GTM 未发布、Google Ads 未配置/未验收。
- [ ] Google Ads 广告监测：未发现已上线的 Google Ads 转化、再营销、动态再营销或增强型转化；GA4 与 Ads 的产品关联及导入转化未在本次审计中确认。
- [~] 标准电商事件：代码已有 `view_item`、`add_to_cart` 等部分事件；缺少 `begin_checkout`、`purchase` 的已验收闭环，且线上全部未发送。
- [ ] 服务端转化追踪：未发现 Meta CAPI 或 Google Ads 服务端 conversion 实现。
- [~] `useAnalytics` 与页面事件：PDP、列表、搜索、Cart、Newsletter 已有接线；Hosted Checkout / Purchase 由外部链路承担但尚未完成端到端验证，线上开关关闭。
- [~] Consent Mode v2：代码已映射四个 Google 同意字段并与 Shopify 同意状态联动；GTM consent 模板尚未发布，线上无法验证 Consent Mode v2 的实际命中情况。

## 线上实测

测试日期：2026-09-22（Asia/Shanghai）
测试站点：`https://ozero.com`

### 浏览器请求与 `dataLayer`

使用全新浏览器上下文分别检查首次进入、接受全部 Cookie 后以及进入商品详情页后的状态：

| 检查项 | 同意前 | 接受全部后 | 商品页导航后 |
|---|---:|---:|---:|
| `window.dataLayer` | 不存在 | 不存在 | 不存在 |
| `window.gtag` | `undefined` | `undefined` | `undefined` |
| `googletagmanager.com` 请求 | 0 | 0 | 0 |
| `google-analytics.com` / `g/collect` 请求 | 0 | 0 | 0 |
| Google Ads / DoubleClick 请求 | 0 | 0 | 0 |
| Shopify 同意状态 | 未授权 | analytics / marketing / preferences 均为 `yes` | 保持授权 |

接受全部 Cookie 后，Shopify Customer Privacy 确实保存了授权，横幅也正常关闭；但 Google 脚本仍未加载。因此问题不是“访客未同意”，而是生产分析配置没有放行。

线上 Nuxt public runtime config 的实际值为：

```text
analytics.enabled = false
analytics.environment = "off"
analytics.gtmId = "GTM-NC2VH8NF"
analytics.allowedHosts = "138.197.105.78"
analytics.debug = false
analytics.itemContractVerified = false
```

其中至少有三个独立阻断条件：`enabled=false`、`environment=off`、`allowedHosts` 不包含 `ozero.com`。即便先修复这些开关，`itemContractVerified=false` 仍会让生产电商事件被 runtime 丢弃。

### 浏览器 Tag Assistant

已打开 Tag Assistant 并尝试针对正式站建立预览检查，但正式站没有加载 GTM 容器，因而无法建立可用的标签调试会话，也没有可展示的 tag firing / consent 命中记录。本项结论为 **未连接/未检测到线上标签**，不是“Tag Assistant 验收通过”。

待生产配置和 GTM 版本发布后，必须重新运行 Tag Assistant，逐页验证 Consent、GA4 Configuration、GA4 Event 和 Ads 标签的触发/阻止原因。

## Google 后台实测

### GA4

- GA4 账号/媒体资源：`ozero-bml / ozero`
- Web 数据流：`ozero dtc`
- 数据流 ID：`15758404866`
- Measurement ID：`G-91VYTDNK7B`
- 后台状态：过去 48 小时未收到数据；未在 `ozero.com` 检测到 Google 代码。
- 已关联的网站代码：0。
- Enhanced Measurement：总开关开启，页面浏览、滚动、出站点击、站内搜索、表单互动、视频互动、文件下载均显示开启。
- 数据遮盖：邮箱遮盖有效；URL query parameter keys 未配置。

Enhanced Measurement 当前设置存在未来重复或隐私噪声风险：本项目已经自行发送 SPA `page_view` 和 `search`，也有 Newsletter 事件。正式启用前应关闭浏览器历史变化自动 page view、站内搜索和表单互动，或明确由 GA4 自动采集而移除对应自定义事件，不能两边同时发送。

### Google Tag Manager

- 容器：`OZERO Storefront`
- Container ID：`GTM-NC2VH8NF`
- 容器后台显示“最近无数据”。
- 默认工作区显示 **56 项待提交变更**：0 修改、56 新增、0 删除。
- 可见草稿包含 Consent 变量/触发器，以及 `page_view`、`view_item_list`、`select_item`、`view_item`、`add_to_cart`、`remove_from_cart`、`view_cart`、`search`、`checkout_redirect`、Newsletter 等 GA4 标签。
- 工作区仍有“预览”和“提交”入口，未见已发布版本证据。

这说明 GTM 配置目前只是工作区草稿，不能作为线上已部署证据。

### Google Ads

本次没有进入 Google Ads 项目核对产品关联和转化操作，因此“GA4 ↔ Ads 已关联”保持 **未确认**。代码、线上请求和当前 GTM 草稿中均未发现已上线的 `AW-` 目标、Ads conversion、remarketing、dynamic remarketing 或 enhanced conversions 证据；仓库文档也将 Ads 配置标记为暂缓。

## 代码覆盖情况

| 能力 | 仓库状态 | 线上状态 |
|---|---|---|
| 同意后加载 GTM | 已实现 Shopify privacy → Google consent 映射和手动加载 | 未加载 |
| `page_view` | 已实现 SPA 路由上报和私密路径清洗 | 未发送 |
| `view_item_list` / `select_item` | 已实现列表可见和点击事件 | 未发送 |
| `view_item` | 已接入 PDP | 未发送 |
| `add_to_cart` / `remove_from_cart` | 已在远端 Cart 确认后发送 | 未发送 |
| `view_cart` | 已接入 Cart 页面/抽屉 | 未发送 |
| `begin_checkout` | 未实现标准事件；目前仅有自定义 `checkout_redirect` | 未发送 |
| `purchase` | Nuxt 明确不发送，计划由 Shopify Hosted Checkout / Google & YouTube 承担 | 未验证 |
| Google Ads 转化/再营销 | 未发现完整实现 | 未发送 |
| 服务端 conversion / Meta CAPI | 未实现 | 未发送 |

现有生产保护会在 `itemContractVerified=false` 时丢弃所有电商事件。这个保护是合理的，但必须用 Shopify / Google & YouTube 的真实商品 ID 样本完成契约核对后才能打开，否则 Ads 动态再营销和商品级归因容易出现不可用 ID。

## 主要风险

1. 当前所有 GA4/Ads 投放数据均为零，广告点击、浏览、加购和销售无法归因。
2. 即使只打开生产变量，未发布的 GTM 工作区仍不会让标签上线。
3. 如果不先处理 GA4 Enhanced Measurement，发布后可能出现重复 `page_view`、重复 search 或不必要的表单采集。
4. 当前没有已验收的 `purchase` 来源，不能计算可靠 ROAS，也不能安全优化 Purchase 转化。
5. 若 Nuxt、Shopify Google & YouTube 应用和服务端同时发送购买，必须以 `transaction_id` 去重，否则会重复计数。
6. Google Ads 关联、转化主次设置、增强型转化和 remarketing 尚无后台验收证据。

## 建议的补齐顺序

### P0：先让基础采集可验证

1. 在部署环境修正 production analytics 变量：启用开关、环境设为 `production`、允许主机改为 `ozero.com`。
2. 暂时保持 `itemContractVerified=false`，先只验证 consent 和非电商事件。
3. 处理 GA4 Enhanced Measurement 的重复采集风险。
4. 用 GTM Preview + Tag Assistant 对同意前、拒绝、仅分析、全部同意四种状态做验证。
5. 提交并发布经验证的 GTM 版本，再检查 GA4 DebugView / Realtime。

### P1：补齐电商漏斗和购买闭环

1. 用真实 Shopify 商品样本确认 `item_id`、variant、currency、value、quantity 契约，再启用 `itemContractVerified`。
2. 将结账动作标准化为 `begin_checkout`；不再用 `checkout_redirect` 替代标准漏斗事件。
3. 明确 Hosted Checkout 的唯一购买事实来源。推荐由 Shopify Google & YouTube 官方应用或订单 webhook/server adapter 发送 `purchase`，Nuxt 感谢页不重复发送。
4. 使用稳定的 Shopify order / transaction ID 做跨端去重，并完成一笔真实测试订单的 DebugView 和 GA4 报表验证。

### P2：Google Ads

1. 核实 GA4 与 Google Ads 产品关联、自动标记和跨域归因。
2. 决定 Purchase 的唯一主要转化：Ads 原生 conversion 或 GA4 导入二选一作为 Primary，另一项设为 Secondary，避免重复出价。
3. 配置 remarketing / dynamic remarketing 的商品参数，并用 Diagnostics 核对 Merchant Center 商品 ID。
4. 通过 Shopify 官方 Google & YouTube 应用或受控服务端路径启用 Enhanced Conversions；不要把邮箱、电话等 PII 推入普通 `dataLayer`。

### P3：服务端与 Meta

浏览器链路稳定后，再实现 Google Ads server conversion 和 Meta CAPI。两者都需要 consent gating、事件 ID / transaction ID 去重、重试队列、失败告警和数据保留策略；不建议在基础 GA4 尚未上线时同时展开。

## 上线验收门槛

- 同意前：无非必要 Google 存储；Tag Assistant 能解释每个被阻止标签的 consent 原因。
- 同意后：`dataLayer` 出现标准事件，GTM/GA4 请求可见且参数与业务一致。
- SPA 导航：每次有效页面浏览只计一次。
- 电商事件：商品 ID、币种、金额、数量与 Shopify 一致。
- Purchase：一笔测试订单在 GA4 和 Ads 中只记一次，退款策略有明确来源。
- GA4：DebugView、Realtime 和 24 小时后的标准报表均有数据。
- Google Ads：转化诊断无标签错误，Primary/Secondary 设置符合出价策略。
- 拒绝 Cookie：分析和广告标签不触发；重新授权/撤回后状态即时更新。

## 本次审计边界

- 未提交测试付款，因此没有验证真实 `purchase`、退款或增强型转化。
- 只读审计阶段未修改配置；其后的补齐实施进度见下节。
- 未发布 GTM 容器。
- 当前登录 Google 账号下未发现可用 Google Ads 项目，无法继续 Ads 关联验收。

## 补齐实施进度（2026-09-22）

- 已按 GA4 标准事件名将站内结账跳转从 `checkout_redirect` 统一为 `begin_checkout`，同步更新 adapter、GTM sink、运行时门禁、购物车调用点和回归测试。
- GTM Default Workspace 已同步为 `CE - ozero_begin_checkout` / `GA4 - begin_checkout`，仍是未发布草稿；正式发布前必须完成 Preview / Tag Assistant 验证并由负责人确认。
- 生产共享环境已将 analytics 开关改为启用、环境改为 `production`、允许域名改为 `ozero.com`；备份为 `/srv/ozero/backups/analytics-20260922T064843Z-storefront.env`。这些设置要在下一次生产 release 创建后才会进入运行容器。
- GA4 Web 数据流已关闭站内搜索、表单互动和浏览器历史变更自动 page view，降低重复及不必要采集风险。
- `NUXT_PUBLIC_ANALYTICS_ITEM_CONTRACT_VERIFIED` 继续保持 `false`。真实商品 payload、币种、金额和唯一 purchase 来源完成联调前，生产电商事件继续由安全门禁丢弃。
- 当前登录 Google 账号下未发现可用 Google Ads 项目，因此 Ads 关联、转化、再营销、增强型转化及服务端 conversion 暂不能配置；未创建新广告项目。
- `purchase` 仍由 Shopify 官方 checkout completion 链路承担唯一来源，Nuxt 不发送。真实订单联调尚未执行。
- 本地质量门槛：完整 Vitest 283 个文件、1945 项通过；以 `NUXT_PUBLIC_SITE_URL=https://ozero.com` 运行 `pnpm build:dev` 构建通过。
- 生产分支补齐提交为 `ac4f9c6`，Consent 去重修复为 `1ef9c91`；对应 GitHub Actions 运行 `35701768769` 与 `35711639939` 均成功，正式健康端点确认当前 release 为 `1ef9c910417c0642781f59da8ce9e7f4eee3489e-35711639939-1`。
- 相同 Shopify 权限重复通知已在 Google transport 边界去重：同一四项 Google consent 状态只发送一次，真实权限变化仍会发送新 update。目标测试、完整测试和构建均通过，正式站同意、SPA 导航及原样保存选择后均只保留 1 次 `ozero_consent_update`。
- GTM 已于 2026-09-22 22:22 发布版本 2 `2026-09-22 GA4 consent + pageview`，包含 18 个标签、17 个触发器和 25 个变量；Tag Assistant、GA4 Realtime 与无 Preview 网络请求验证均通过。
