# Shopify Headless：GA4 与 Google Ads 设计说明

日期：2026-09-11。状态：设计与实施计划已编写，业务实现和外部配置尚未执行。

## 1. 已确认的目标与事实

- 第一阶段仅接 GA4 + Google Ads；保留 Nuxt 4 店面和 Shopify Hosted Checkout。
- 用户已在 Shopify 后台安装 Google & YouTube。尚未核验 Google 账号连接、GA4 数据流、Ads 转化动作和应用配置是否完成。
- 正式店面 canonical 固定为 `https://ozero.com`，仍在迁移；`www.ozero.com` 仅永久重定向到 apex。Shopify checkout 使用平台实际返回并通过 allowlist 的 hostname；这些是部署目标，不是已绑定事实。此前以 www 为店面的规划已被 2026-09-16 安全加固设计取代。
- Shopify 永久店铺域名为 `gv1j1n-cf.myshopify.com`。当前本地站点配置为 `http://localhost:3000`，临时 Tunnel 只用于开发，不作为正式归因域名。
- 本次仅授权编写计划文档。执行代码任务仍需用户明确说 `begin`；安装应用不等于授权广告投放、付款测试或任意后台写操作。

## 2. 当前代码基线

| 位置 | 已核验的现状 | 对实施的影响 |
|---|---|---|
| `composables/useAnalytics.ts` | `track(name, payload)` 分发到 registry | 保留统一入口，补类型、过滤和接收端 |
| `services/analytics/registry.ts` | 模块级 sink 数组，隔离同步异常，无取消注册 | 防止开发热更新或重装插件重复注册 |
| `app/plugins/analytics.client.ts` | 只广播 `ozero:track` | 不存在真实 Google 上报 |
| `composables/useNewsletterPopup.ts`、`components/marketing/NewsletterPopup.vue` | 已有 6 类弹窗事件，部分 payload 使用 `route.fullPath` | 保留语义，统一清理页面地址，禁止携带邮箱 |
| `stores/cart.ts` | 加购请求去重与队列；数量修改乐观更新；移除/换规格有服务端确认路径 | 在确认成功的业务操作中生成事件，不监听任意 items 变化 |
| `composables/useCart.ts:proceedToCheckout` | 等购物车写入、更新市场、获取服务端校验后的新 URL，再 `navigateTo(..., { external: true })` | 不假定普通链接自动装饰适用于该跳转 |
| `types/product.ts` | `skuId` 实际承载 Shopify variant GID；卡片不一定有具体变体 | 禁止把字段名 skuId 当作商家 SKU，商品 ID 规则先与官方应用核对 |
| `config/storefront-markets.ts` | 英文 US/USD 可结账；日文 JP/JPY 可浏览但 `checkoutEnabled: false` | JPY 验证浏览/购物车及适配器，不为分析任务开启日本结账 |
| `nuxt.config.ts`、`package.json` | 已启用 `@nuxt/scripts`；安装版本检查为 1.3.0，声明范围为 ^1.1.1 | 使用已安装 API，无需新增整个 Shopify 模块 |

工作区已有大量未提交的商城迁移等修改。执行前以当时磁盘状态重新定位；不得回滚、覆盖或混入这些改动。历史 Tarbo 埋点文档不作为本方案依据。

## 3. 方案选择与职责

| 方案 | 判断 |
|---|---|
| Nuxt GTM + Shopify 官方 Google & YouTube | 本期采用。复用现有事件入口；Google 结账测量由官方集成负责 |
| 在 Shopify Custom Pixel 内运行 GTM | 不采用。Google 明确不支持这一运行方式，跨域和调试等能力有局限 [S1] |
| 从一开始自建服务端 GTM / Measurement Protocol / 订单补报 | 后续独立项目。需要归因身份、同意、去重、退款和运维设计，当前不具备必要性 |

```mermaid
flowchart LR
  A[Nuxt 页面与成功业务操作] --> B[useAnalytics：类型化事件]
  B --> C[字段白名单 / 路由清理 / 同意与环境门禁]
  C --> D[dataLayer → 店面 GTM]
  D --> E[GA4：同一个正式 Web 数据流]
  D --> F[Google Ads 标签与 Conversion Linker]
  A --> G[现有安全结账跳转]
  G --> H[Shopify Hosted Checkout]
  H --> I[Google & YouTube 官方集成]
  I --> E
  I --> J[Google Ads：唯一主要购买转化]
  K[Shopify Customer Privacy API] --> C
  K --> H
```

图中归因连续性必须通过 G3 验收，连线不表示已经验证。Nuxt 与 Shopify 不共享 JavaScript 上下文或内存事件总线。

### 第一阶段边界

- 包含 Nuxt 店面漏斗、官方结账事件、Ads 购买测量、同意状态对接、GA4 报表配置和运维文档。
- Google Ads 唯一主要购买转化来自官方应用；GA4 purchase 可用于分析。即使导入 Ads，也只能作为次要观察项，且不能被活动自定义目标再次用于出价。
- 不创建广告系列、预算或付费测试；不接 Meta、不自建购买补报、不实现退款事件自动回传。
- Shopify 原生 Headless Analytics（后台访问量 / Live View）是独立目的地，本期不接入。保留 sink 扩展点；不能把 GA4 完成描述成 Shopify 后台访问统计也已完成。
- 不改变已有支付、会话绑定、Origin、买家 IP、市场准入和 checkout URL 校验。

## 4. 事件与计数规则

| GA4 事件 | 唯一责任端 | 触发和去重口径 |
|---|---|---|
| `page_view` | Nuxt 负责店面；官方应用负责 Shopify 页面 | 初次客户端页面就绪一次；一次成功路由导航一次；标题变化、hydration、hash 变化不另计 |
| `view_item_list` | Nuxt | 有列表上下文的真实商品卡片至少 50% 可见并持续 250ms；同导航/列表/商品一次；追加分页只发送新曝光 |
| `select_item` | Nuxt | 点击商品跳转链接一次；快捷加购按钮不额外算选择商品；不拦截原跳转 |
| `view_item` | Nuxt | PDP 的有效当前商品首次展示一次；非 fetch 函数调用；切换颜色不重新计一次页面浏览 |
| `add_to_cart` | Nuxt | Shopify 确认增加后的实际正数量差；重复点击共用一个请求只能发一次 |
| `remove_from_cart` | Nuxt | 确认删除或减量后的实际负数量差；失败、过期响应、自动对账不计 |
| `view_cart` | Nuxt | 购物车页准备完成或抽屉从关闭到打开，非空且非同步错误；数量变动不重发 |
| `search` | Nuxt | 新关键词的第一页结果成功展示，包括零结果；加载更多、重试同一已成功结果不重发；敏感搜索词不上报 |
| `checkout_redirect` | Nuxt，自定义辅助事件 | 所有现有校验通过，即将使用新 URL 跳转一次；表示跳转尝试，不代表结账页加载成功 |
| `begin_checkout` | 官方应用 | Shopify `checkout_started`；Nuxt 不另发 |
| `add_shipping_info`、`add_payment_info` | 官方应用 | 平台支持且对应步骤发生时；加速支付不强求出现所有中间步骤 |
| `purchase` | 官方应用 | Shopify `checkout_completed`；本地支付结果页、订单查询、购物车清空都不是来源 |
| 6 个 `newsletter_*` 现有事件 | Nuxt | 保留曝光/关闭/有效提交/成功/失败/复制语义；成功不等于新客户或新账户 |

`newsletter_popup_success` 可在 GA4 标记为业务关键事件，但不是本期 Ads 主要购买转化。Shopify 官方事件映射和金额口径见 [S3]；浏览器结账完成事件会受页面加载失败影响 [S9]。

### 商品与金额

1. 内部事件保留独立 `productId`、`variantId`、名称、单价、数量，ID 用字符串，不能转换为 JS Number。平台格式化集中在 `services/adapters/ga4.adapter.ts`。
2. G0 抓取一个脱敏后的官方应用 purchase 样本，确定实际 GA4 `item_id` 规则，再定前端 adapter。不得猜测为 merchant SKU、数字 variant ID 或 `shopify_US_...`。官方文档的 items 字段不等于该店最终网络输出的全部细节。
3. 商品列表缺少对应变体时不构造假变体。若已确认的规则依赖变体，只在现有 Shopify adapter 中暴露与展示价格一致的真实变体标识；无法确定时保留商品维度事件并明确标记身份匹配缺口，禁止宣称商品级全漏斗通过。
4. `value` 是本事件 `items` 中成交单价乘数量的合计，排除运费与税。购物车视图优先使用确认后的 `lineTotal` 分摊单价；变更事件使用该动作对应的前/后快照，不把整车金额当作加购金额。
5. USD 等金额使用主货币单位；JPY 不除以 100。使用货币的小数位规则做汇总精度处理，不直接解析 UI 格式化字符串。不同币种不能放入同一 ecommerce 事件；无法确认币种/有效价格时丢弃该 ecommerce 事件，购物流程照常。
6. purchase 的折扣后商品金额、tax、shipping、currency、transaction_id 以官方应用实际输出验收，不能拿含税运费的订单 total 直接比较 `value`。不假定 transaction_id 恰好等于后台显示的 `#订单号`。

## 5. 同意管理、数据和环境边界

### 同意来源与执行顺序

- Shopify Customer Privacy API 是偏好来源，使用其允许处理的方法取得状态；只监听 `visitorConsentCollected` 会漏掉初始状态，必须先读再订阅。
- 使用 Shopify 官方 banner，并在页脚提供 Cookie settings 入口；本期覆盖 en/ja。既有 Newsletter 邮件营销勾选不等于广告追踪授权。
- 初始状态 unknown 时不加载 GTM。API 失败时保持关闭，不影响购物和结账；可通过偏好入口重试。
- 首期采用保守的标签加载门禁：没有任何相关处理权限时不加载 Google 标签；已获允许后不回放拒绝期间的历史行为，只补当前仍可见的页面/商品视图。
- GTM 模板在 Consent Initialization 设置四项 denied，并通过 `updateConsentState` 应用实际状态；不用 Custom HTML 中排队的 `gtag('consent','update', ...)` 替代 GTM consent APIs [S5]。
- `analytics_storage` 对应 analyticsProcessingAllowed；`ad_storage` 对应 marketingAllowed；`ad_user_data`、`ad_personalization` 首期要求 marketingAllowed 且 saleOfDataAllowed。GPC/撤回会重新读取 API，而不是按语言猜测地区。
- 撤回时先应用最新 consent，再清空本项目待发队列并停止对应业务事件。已加载 Google 标签对 consent 更新的协议请求遵从 Consent Mode，不能承诺撤回后任何 Google 网络请求都绝对为零。
- consent 的保存和跨页面共享交给 Shopify API，不直接编辑 Shopify Cookie。正式 apex 店面与 checkout 的实际根域配置必须满足官方自定义店面 consent 共享要求 [S4]。

### 字段与 URL

- 只发送事件白名单和字段白名单；未知事件不会自动进入 Google。现有调试总线收到的也必须是清理后的对象。
- 不发送邮箱、电话、地址、客户 ID、身份令牌、cart ID 的 secret key、完整 checkout URL、订单查询输入和任意原始接口对象。日志不记录原始 payload。
- 私密路由覆盖带 locale 前缀的 account/login/register/auth/orders/payment/shopify。直接进入这些路由不加载 GTM；从公开页面 SPA 进入时更新 Google 的安全页面上下文，阻止业务事件，测试自动事件也不泄漏真实路径。
- 搜索路径标准化为 `/search` 或 `/ja/search`，不把关键词直接放入 page_location 或 page_title。敏感词（邮箱、电话号码、URL/token 形态、超长值）不发送 search 事件；普通搜索词最长 100 字符。
- page_location 只保留已知公开路由与允许的 page 参数；营销参数只在获得相应处理权限后用于首次落地归因。UTM 限长并清理控制字符，Google click ID 交给官方标签处理，不自行伪造或复制到业务事件。
- referrer 仅保留经清理的来源，不含私密路径、query、fragment；内部页面跳转不得不断附加 UTM 覆盖原来源。
- GA4 自动页面浏览、history 页面浏览、站内搜索和表单等增强测量需与手工事件对齐，首期关闭会重复或泄漏内容的自动采集。关闭 Nuxt 自动 page_view 不得影响 Shopify 应用自己的 page_view。

### 隔离与故障

- 配置默认 disabled；生产仅精确匹配 `ozero.com` 才启用店面 sink。`www.ozero.com` 仅作为重定向来源，不启用店面 sink。非生产只有显式开启且使用测试 GTM / GA4 的主机可上报；mock 数据只进入测试环境。
- 功能开关不以 `import.meta.dev` 单独决定；不能把 staging 生产构建误认为正式站点。
- sink 同步/异步失败隔离；业务事件不等待网络。获准后脚本加载期间最多缓存 50 条，最长 10 秒，按 FIFO；撤回、加载失败、过期即清空。没有权限期间不排队。
- 不生成新的自定义访客 ID；GA4 client/session 标识由 Google 标签管理，不从 Shopify 客户身份拼接。

## 6. 正式归因与 Google 后台

- 安装 Google & YouTube 后仍需完成 GA4 Web 数据流和 Ads 账户连接、转化设置；GTM 容器单独创建，仅服务 Nuxt [S2]。
- 两端使用同一正式 GA4 Web 数据流。GA4 设置实际 apex/checkout 域名并检查 _ga cookie domain、client_id、session_id、来源。相同根域降低障碍，但并非通过证明 [S6]。
- 现有 JS 导航先按官方标签同根域 Cookie 共享能力测试。必须保留 Shopify 新 URL 和全部不透明参数，不能字符串替换 myshopify 主机、使用缓存 URL 或自行生成 `_gl`。
- 如果跨域仍断开：记录失败链路、Cookie 和已脱敏网络证据；检查域名、标签、consent、重定向、加速支付。需要程序化 linker 改动时必须另附当前官方支持依据与最小验证，禁止依赖私有 `google_tag_data` 接口。未解决前只宣称店面行为与订单测量分别可用，归因关卡不通过。
- Ads 主要目标仅官方应用 purchase；加购、开始结账、订阅为次要或不导入。增强型转化由官方应用配置并核验权限，不由 Nuxt 把客户数据推入 dataLayer。
- GA4 报表使用统一时间区间、时区和币种口径；Ads 归因窗口、点击日期与 GA4 事件日期、Shopify 下单/付款口径不强求逐日完全相同。
- 同一真实 Shopify 店铺的官方应用不会自动跟随 Nuxt 的测试 Measurement ID。隔离测试优先使用独立测试店铺；本店未上线时可由运营在受控窗口将两端连到测试流，完成后一起切回。禁止只切 Nuxt 然后声称全链路隔离完成。

## 7. 完成关卡

| 关卡 | 通过证据 | 不满足时 |
|---|---|---|
| G0 配置与契约 | 非敏感配置清单、官方应用事件样本、item_id/value 映射决策 | 代码可按安全默认开发，真实 ecommerce 发布受阻；不编造配置 |
| G1 代码质量 | 关键路径单测、typecheck、build:dev、现有结账回归 | 修复后再进入集成 |
| G2 店面联调 | 同意四组合、SPA、商品/购物车/搜索/订阅、无泄密、GTM 去重证据 | 不启用生产 sink |
| G3 正式域名全链路 | 正确同意与 client/session 延续、同一订单一次 purchase、金额与来源检查 | GA4/Ads 不标为归因可用 |
| G4 发布与运营交接 | 配置版本、Ads 唯一主要目标、回滚演练、报表和文档 | 保持测试状态 |

当前只完成设计。真实订单/广告点击需运营在明确授权的测试条件下执行；禁止为了验收擅自支付或花广告费。

## 8. 官方依据（核对于 2026-09-11）

- [S1 Google：Shopify Custom Pixel 限制](https://support.google.com/analytics/answer/16000892)
- [S2 Google & YouTube 安装与测量配置](https://support.google.com/analytics/answer/16030792)
- [S3 Shopify Google 事件与参数](https://developers.google.com/tag-platform/gtagjs/reference/shopify-event-parameters)
- [S4 Shopify Customer Privacy API](https://shopify.dev/docs/api/customer-privacy)
- [S5 GTM Consent APIs](https://developers.google.com/tag-platform/tag-manager/templates/consent-apis)
- [S6 GA4 跨域测量](https://support.google.com/analytics/answer/10071811?hl=en)
- [S7 Google 标准事件](https://developers.google.com/tag-platform/gtagjs/reference/events)
- [S8 GA4 SPA 测量](https://developers.google.com/analytics/devguides/collection/ga4/single-page-applications)
- [S9 Shopify checkout_completed](https://shopify.dev/docs/api/web-pixels-api/standard-events/checkout_completed)
- [S10 Nuxt Scripts GTM](https://scripts.nuxt.com/scripts/google-tag-manager)

技术选择来自以上文档和本仓库检查；具体店铺是否满足条件仍以 G0/G3 证据为准。
