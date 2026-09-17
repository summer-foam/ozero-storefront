# Shopify Headless GA4 + Google Ads Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. 本计划按顺序执行；不要仅因计划存在就自动派发子代理。

**Goal:** 为 OZERO Nuxt 店面与 Shopify 托管结账建立可验收的 GA4 购物漏斗和 Google Ads 购买归因。

**Architecture:** Nuxt 复用 `useAnalytics`，把经过类型约束、脱敏和同意门禁的事件发送到店面 GTM。Shopify Google & YouTube 独占结账阶段事件与 purchase，上报到同一个正式 GA4 Web 数据流和唯一的 Ads 主要购买转化。跨域与商品标识一致性通过真实配置样本验证，不假定安装应用就自动完成。

**Tech Stack:** Nuxt 4、Vue 3、Pinia、现有 `@nuxt/scripts`（检查时安装 1.3.0）、TypeScript、Vitest、Shopify Customer Privacy API、GTM Web、GA4、Google Ads、Google & YouTube。

**Spec:** [设计说明](../specs/2026-09-11-headless-google-analytics-design.md)。执行前完整阅读；以下任务沿用其事件、同意、环境和金额口径。

## Global Constraints

- 第一阶段仅接 GA4 + Google Ads；保留 Nuxt 4 店面和 Shopify Hosted Checkout。
- 用户已明确回复 `BEGIN`，授权执行本计划的本地实现。未执行生产发布、广告预算或真实支付。
- 不创建广告系列、预算或付费测试；不接 Meta、不自建购买补报、不实现退款事件自动回传。
- 不改变已有支付、会话绑定、Origin、买家 IP、市场准入和 checkout URL 校验。
- Shopify 原生 Headless Analytics（后台访问量 / Live View）是独立目的地，本期不接入。
- 业务组件读取稳定模型，后端字段映射只在 `services/adapters/`；不在组件中调用分析 HTTP API。
- `NUXT_PUBLIC_*` 只放公开标识。不得放 Storefront private token、Admin token、Google 服务账户密钥或 Measurement Protocol secret。
- 工作区已有未提交修改；不 reset、不重建当前分支、不批量 stage 全仓库。文档日期不替代执行时的源代码检查。
- 生产 sink 默认关闭；测试、mock、未允许的主机不得进入生产 Google 目的地。
- Nuxt 不发送 `begin_checkout`、`add_shipping_info`、`add_payment_info`、`purchase`。
- “有事件到达”“完成跨域归因”“Ads 可用于出价”是不同验收结论。

---

## 0. 状态、执行顺序和输入

### 当前状态

- [x] 用户确定 GA4 + Google Ads 为第一阶段范围。
- [x] 用户确认正式域名为 ozero.com，尚在迁移。
- [x] 用户确认已安装 Google & YouTube。
- [x] 只读核验当前代码、环境域名、Nuxt Scripts 已安装接口与官方文档。
- [x] 编写本计划及设计说明。
- [x] 用户授权开始实施（BEGIN）。
- [ ] Google 账号/数据流/转化配置核验。
- [ ] 代码实现、后台配置、联调及正式域名验收。

### 实施状态（2026-09-11）

店面代码已接入并保持默认关闭。用户确认 GTM 容器和 GA4 数据流尚未创建，因此后台配置、官方 purchase/item ID 样本、Google 接收和正式归因验收仍未执行。可操作的后台步骤、事件口径和关卡记录位于 [docs/analytics](../../analytics/google-tag-manager.md)。本计划下方的步骤保留原始验收要求，不因本地单测通过而勾选外部配置项。

### 外部输入清单

以下是执行期间需要从账号/后台取得的配置，不是需要在计划中猜测的值。空值统一视为未配置并关闭对应能力。

| 输入 | 获取位置 / 责任 | 影响 |
|---|---|---|
| 正式与测试 GTM Container ID | Google Tag Manager / 运营 | 标签加载及隔离 |
| 正式与测试 GA4 Measurement ID、数据流 | GA4 / 运营 | Nuxt 与 Shopify 目的地一致性 |
| Ads customer ID、AW tag ID、purchase action ID/label | Ads + Google & YouTube / 运营 | Ads 标签与主要转化 |
| 官方应用连接状态与 purchase 样本 | Shopify / 运营配合开发 | item_id、transaction_id、金额契约 |
| www/checkout 域名绑定、DNS/TLS 状态 | 域名平台、部署平台、Shopify / 运营 | 正式跨域与 consent 验收 |
| Headless public Storefront token | Shopify Headless 配置 / 运营 | 官方隐私 banner 初始化；不得使用现有 private token 替代 |
| Shopify Customer privacy 地区设置 | Shopify / 运营 | 隐私 API 允许处理状态 |
| 受控测试入口 | 测试店铺或本店上线前测试窗口 / 运营 | 结账端与店面端接同一个测试流 |

建议顺序：Task 1 → Task 2 → Task 3 → Task 4 → Task 5 → Task 6 → Task 7 → Task 8 → Task 9 → Task 10 → Task 11。

域名迁移期间可完成 Task 1 的配置盘点以及 Task 2–9 的本地/测试工作。Task 10 的正式域名部分必须等待真实绑定；不能用 trycloudflare 与 myshopify 的结果替代。

## 1. 文件结构与责任

以下列出预期创建/修改路径；代码文件在实施时创建，本计划不创建业务代码。

| 文件 | 责任 |
|---|---|
| `types/analytics.ts` | 平台无关事件、商品和上下文契约 |
| `types/nuxt-analytics.d.ts` | Nuxt 注入的 runtime 与 privacy 类型 |
| `config/analytics-runtime.ts` | 配置解析、主机、环境、开关校验 |
| `services/adapters/ga4.adapter.ts` | 稳定模型到 GA4 参数及已核实商品 ID 格式 |
| `services/analytics/privacy.ts` | 页面、关键词和事件字段清理，权限映射 |
| `services/analytics/registry.ts` | 每个 Nuxt 应用实例的 sink 注册与清理 |
| `services/analytics/runtime.ts` | 同意与就绪状态、限额队列、去重门禁 |
| `services/analytics/gtm.sink.ts` | dataLayer 事件封装，不调用业务 API |
| `services/analytics/shopify-privacy.client.ts` | 包装官方 browser API、banner 加载和事件订阅 |
| `services/analytics/cart-events.ts` | 确认快照和操作意图到购物车事件 |
| `app/plugins/customer-privacy.client.ts` | 全站一个 privacy 生命周期 |
| `app/plugins/analytics.client.ts` | 客户端 runtime、GTM 加载、调试 sink，注入给 composable |
| `composables/useAnalytics.ts` | 保留调用入口，服务端安全 no-op |
| `composables/useAnalyticsPage.ts` | 页面就绪、导航序号和已清理上下文 |
| `composables/useAnalyticsList.ts` | 可见性、列表上下文与商品点击事件 |
| `composables/useTrackingConsent.ts` | 页面/页脚读取偏好状态和重新打开设置 |
| `components/privacy/CookieSettingsButton.vue` | 可访问、可重试的偏好入口 |
| `components/layout/AppFooter.vue` | 接入偏好按钮，不在组件中操作 Shopify API |
| `nuxt.config.ts`、三份 `.env*.example` | 公开配置、安全默认与部署说明 |
| `docs/analytics/google-tag-manager.md` | 容器变量、模板、标签、触发器逐项配置 |
| `docs/analytics/shopify-google-setup.md` | 官方应用、GA4、Ads、域名配置与样本决策 |
| `docs/analytics/event-catalog.md` | 最终事件/参数/触发点/责任端 |
| `docs/analytics/verification.md` | 分关卡测试步骤、证据格式和实际结果 |
| `docs/analytics/operations.md` | 指标口径、变更、监测与回滚 |
| `README.md` | 真实状态、启用入口和文档索引 |

只有身份样本证实需要时才调整 `types/product.ts`、`services/adapters/shopify-product.adapter.ts` 及对应 query 中的跟踪变体数据；不新增 Nuxt Shopify 模块，不迁移现有接口架构。

## Task 1: 核实官方应用、数据流与商品契约（G0）

**Files:** Create `docs/analytics/shopify-google-setup.md`；Create `test/fixtures/analytics/google-checkout-contract.json`（取得真实样本后，仅保存脱敏后的字段结构和合成测试值）。

**Interfaces:** Produces 已核实的配置表、商品 ID 规则、金额/订单规则和环境切换步骤，供 Task 2/5/10 消费。

- [ ] 记录当前分支、`git status --short`、相关文件变化；用 CodeGraph 重定位 `useAnalytics`、`useCart`、`useCartStore`。保留已有修改。
- [ ] 逐项检查 Google & YouTube 是否完成账号连接、GA4 Web stream、Ads 账户和测量配置；“安装完成”单独打勾，不代替其他项。
- [ ] 记录计划使用的 www/checkout 主机；核实 Shopify 实际支持和返回的结账主机。此任务不通过修改 URL 字符串模拟域名绑定。
- [ ] 选择测试方式：独立测试店铺优先；否则本店上线前，由运营在受控窗口把官方应用和 Nuxt 同时接到测试流。记录切回步骤，不能为了测试擅自改变运行中的生产目的地。
- [ ] 取得官方应用 `begin_checkout` 样本；在获准的测试订单条件下取得 `purchase` 样本。只保留商品 ID 格式、字段、数值口径与交易 ID 格式，移除客户/链接/广告点击标识。
- [ ] 将同一测试商品在 Storefront、官方事件、GA4 DebugView/事件详情中的标识列在表中。确定 `toGa4ItemId` 的唯一转换规则；列表无变体数据的处理按设计说明第 4 节执行。
- [ ] 核对 `value + tax + shipping` 与实际订单折扣/税费口径，确认 quantity、currency；记录是否存在运费折扣等差异。不要假定所有总额都用这一简单等式匹配。
- [ ] 记录 Ads 唯一主要购买动作；如果应用默认生成加购/结账目标，明确调整为次要或不计入活动出价目标。

**验收：** 文档标明每项 `已验证 / 等待外部配置 / 不适用` 及证据日期。没有 purchase 样本时可以继续基础代码，但商品身份映射与正式购买验收不能标为完成。

## Task 2: 定义事件、GA4 映射与数据清理

**Files:** Modify `types/analytics.ts`；Create `services/adapters/ga4.adapter.ts`、`services/analytics/privacy.ts`；Create `test/unit/analytics/ga4-adapter.test.ts`、`test/unit/analytics/privacy.test.ts`。

**Interfaces:**

```ts
export interface AnalyticsItem {
  productId: string
  variantId?: string
  name: string
  price: number
  quantity: number
  variant?: string
  listId?: string
  listName?: string
  index?: number
}
export interface AnalyticsContext {
  pageLocation: string
  pageReferrer: string
  pageTitle: string
  locale: string
  country: string
  navigationId: number // internal only, not a GA4 custom dimension
}
export interface EcommercePayload {
  currency: string
  items: AnalyticsItem[]
}
export interface Ga4Event {
  name: string
  params: Record<string, unknown>
}
export interface PrivacyPermissions {
  ready: boolean
  analytics: boolean
  marketing: boolean
  saleOfData: boolean
}
export type GoogleConsent = Record<
  'analytics_storage' | 'ad_storage' | 'ad_user_data' | 'ad_personalization',
  'granted' | 'denied'
>
```

保留现有 `AnalyticsEvent { name: string; payload: Record<string, unknown> }`、`AnalyticsSink` 兼容边界；增加严格事件名联合与 payload map，包含设计中的全部 Nuxt 事件和 6 个 newsletter 事件。Google adapter 只接受该白名单；外部运行时传入未知事件返回 null。

新增函数签名：

```ts
export function toGa4Event(event: AnalyticsEvent, context: AnalyticsContext): Ga4Event | null
export function sanitizePage(input: { url: string; title: string; referrer: string; allowAttribution?: boolean }):
  { location: string; title: string; referrer: string; trackable: boolean }
export function sanitizeSearchTerm(term: string): string | null
export function toGoogleConsent(input: PrivacyPermissions): GoogleConsent
export function toGa4ItemId(item: AnalyticsItem, country: string): string | null
```

`toGa4ItemId` 的实现采用 Task 1 核实的唯一规则；测试 fixture 记录其依据，不实现多个猜测模式。

- [ ] 先写脱敏与禁发事件测试，包含以下独立可运行样例：

```ts
import { describe, expect, it } from 'vitest'
import { sanitizePage, sanitizeSearchTerm, toGoogleConsent } from '../../../services/analytics/privacy'
describe('analytics privacy', () => {
  it('never exports a search keyword in a page URL or title', () => {
    const page = sanitizePage({
      url: 'https://ozero.com/ja/search/alice%40example.com?token=secret#key',
      title: 'Search alice@example.com', referrer: '',
    })
    expect(page.location).toBe('https://ozero.com/ja/search')
    expect(JSON.stringify(page)).not.toMatch(/alice|secret|token/)
  })
  it('does not infer advertising permission from analytics', () => {
    expect(toGoogleConsent({ ready: true, analytics: true, marketing: false, saleOfData: false }))
      .toEqual({ analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' })
  })
  it('rejects personal input', () => {
    expect(sanitizeSearchTerm('alice@example.com')).toBeNull()
    expect(sanitizeSearchTerm('+1 202 555 0100')).toBeNull()
    expect(sanitizeSearchTerm('winter gloves')).toBe('winter gloves')
  })
})
```

- [ ] Run `pnpm test test/unit/analytics/privacy.test.ts test/unit/analytics/ga4-adapter.test.ts`，确认失败原因是新契约未实现。
- [ ] 实现权限映射；unknown 永远 denied，advertising user data/personalization 使用两项交集：

```ts
export function toGoogleConsent(p: PrivacyPermissions): GoogleConsent {
  const state = (allowed: boolean) => p.ready && allowed ? 'granted' : 'denied'
  return {
    analytics_storage: state(p.analytics),
    ad_storage: state(p.marketing),
    ad_user_data: state(p.marketing && p.saleOfData),
    ad_personalization: state(p.marketing && p.saleOfData),
  }
}
```

- [ ] 实现 URL/字段白名单：屏蔽私密路由，搜索地址固定化，去除未知 query/hash；newsletter 的 `pagePath` 不直接转发，改用清理后的 context。检查 encoded URL、控制字符、超长输入和 referrer。
- [ ] `allowAttribution` 默认 false；只有首次公开落地上下文且当前 marketing permission 允许时为 true。此时允许 `utm_source`、`utm_medium`、`utm_campaign`、`utm_id`、`utm_term`、`utm_content`，单值最多 100 字符且拒绝邮箱/电话/URL/控制字符形态；允许 Google 管理的 `gclid`、`dclid`、`gbraid`、`wbraid`、`_gl` 保持原值用于标签归因，但不复制为自定义事件参数或自行持久化。此清理只作用于测量上下文，不重写浏览器真实地址；后续内部导航不附加这些参数。测试分别断言获准 UTM 保留、拒绝时删除、业务 token 永远删除；G3 再验证真实来源。
- [ ] 实现 `toGa4Event`：内部 product/variant ID 转平台字段，数值先检查 finite/非负，quantity 检查正整数；value 由事件 items 求和，统一 currency；清除 ecommerce 与非 ecommerce 参数串联。
- [ ] 增加商品契约测试：GID 保持字符串；同一商品不同 variant；2 件 × USD 19.95 得 39.90；JPY 2980 × 2 得 5960；NaN/缺币种/混币种拒绝；已折扣单价不再次减 compare-at 差额。
- [ ] 执行上述两文件测试，确认通过。Task 1 的真实 ID 样本未就绪时，在交付记录中标出依赖，不能编造 expected ID。

**验收：** 页面/组件不用原始 Shopify DTO；GA4 payload 无隐私数据；Nuxt 传入 purchase 也被拒绝。

## Task 3: 环境门禁与可清理的事件运行时

**Files:** Create `config/analytics-runtime.ts`、`services/analytics/runtime.ts`、`types/nuxt-analytics.d.ts`；Modify `services/analytics/registry.ts`、`composables/useAnalytics.ts`、`nuxt.config.ts`、`.env.example`、`.env.development.example`、`.env.production.example`；Create `test/unit/analytics/runtime.test.ts`、`test/unit/config/analytics-runtime.test.ts`；Modify `test/unit/analytics/registry.test.ts`。

**Interfaces:**

```ts
export interface AnalyticsConfig {
  enabled: boolean
  environment: 'off' | 'test' | 'production'
  gtmId: string
  allowedHosts: string[]
  debug: boolean
}
export interface AnalyticsRuntime {
  track(event: AnalyticsEvent): 'sent' | 'queued' | 'dropped'
  setContext(context: AnalyticsContext): void
  setPermissions(permissions: PrivacyPermissions): void
  setTransportReady(ready: boolean): void
  dispose(): void
}
export function createAnalyticsRegistry(): {
  register(sink: AnalyticsSink): () => void
  emit(event: AnalyticsEvent): void
  dispose(): void
}
export function createAnalyticsRuntime(options: {
  config: AnalyticsConfig
  hostname: string
  isMock: boolean
  send: (event: AnalyticsEvent, context: AnalyticsContext) => void
  now: () => number
}): AnalyticsRuntime
```

新配置放在 `runtimeConfig.public.analytics` 和 `runtimeConfig.public.shopifyPrivacy`；模板使用以下安全默认值，不修改实际本机 `.env.development`：

```dotenv
NUXT_PUBLIC_ANALYTICS_ENABLED=false
NUXT_PUBLIC_ANALYTICS_ENVIRONMENT=off
NUXT_PUBLIC_ANALYTICS_GTM_ID=
NUXT_PUBLIC_ANALYTICS_ALLOWED_HOSTS=
NUXT_PUBLIC_ANALYTICS_DEBUG=false
NUXT_PUBLIC_SHOPIFY_PRIVACY_STOREFRONT_ACCESS_TOKEN=
NUXT_PUBLIC_SHOPIFY_PRIVACY_CHECKOUT_ROOT_DOMAIN=
NUXT_PUBLIC_SHOPIFY_PRIVACY_STOREFRONT_ROOT_DOMAIN=
```

G-/AW- 目的地在 GTM 配置并记录于 setup 文档，不再在 Nuxt 加第二套 gtag loader。public Storefront token 必须按公开权限单独获取。

- [ ] 为配置写测试：字符串 `'false'` 必须 false；production 非 www 主机拒绝；test 主机精确匹配；生产 debug/mock 拒绝；空 GTM ID/非法枚举关闭；不支持任意子域通配。
- [ ] 为 runtime 写行为测试：SSR 不实例化浏览器 sink、拒绝期间不排队、获准但未 ready 时排队、50 条上限、10 秒过期、撤回清空、dispose 后不发送。
- [ ] Run `pnpm test test/unit/analytics/runtime.test.ts test/unit/config/analytics-runtime.test.ts test/unit/analytics/registry.test.ts` 验证新测试先失败。
- [ ] 替换模块级共享数组为 `createAnalyticsRegistry()` 实例；`register` 返回取消函数；将 `AnalyticsSink.send` 明确扩展为 `void | Promise<void>`，同步异常和 Promise rejection 都隔离，开发日志只记 sink 名称/错误类别。
- [ ] 实现 runtime 的有限队列。事件入队时复制已清理 payload 和当时 context；不是发送时读取当前页面。撤回/过期不回放，不能跨页面把旧事件挂到新 context。
- [ ] 更新 `useAnalytics` 从本次 Nuxt app 的注入实例取 runtime；服务端直接 no-op。注册时捕获上下文，异步 store action 内不再次调用 Nuxt composable。Task 3 的 Nuxt 类型只声明 runtime；privacy 注入类型在 Task 4 创建 controller 后再加入，避免引用尚不存在的模块。
- [ ] 补充测试样例：

```ts
it('does not replay events observed without permission', () => {
  let now = 0
  const sent: AnalyticsEvent[] = []
  const runtime = createAnalyticsRuntime({
    config: { enabled: true, environment: 'test', gtmId: 'GTM-TEST01', allowedHosts: ['localhost'], debug: false },
    hostname: 'localhost', isMock: false, now: () => now,
    send: event => { sent.push(event) },
  })
  expect(runtime.track({ name: 'newsletter_popup_view', payload: {} })).toBe('dropped')
  runtime.setPermissions({ ready: true, analytics: true, marketing: false, saleOfData: false })
  runtime.setTransportReady(true)
  now = 100
  expect(sent).toEqual([])
})
```

将 `it/expect`、runtime 与 `AnalyticsEvent` 从实际新模块导入；其余测试用相同已定义接口，覆盖事件上下文快照、两个 app 不共享 sinks、两次插件初始化不重复发送。

- [ ] 重跑三个目标测试文件并确认通过。

**验收：** 配置缺失时商城正常；测试请求不可能通过生产主机门禁；无生产全局调试开关、无新自定义 visitor ID。

## Task 4: Shopify 隐私偏好与 GTM Consent 桥接

**Files:** Create `services/analytics/shopify-privacy.client.ts`、`app/plugins/customer-privacy.client.ts`、`composables/useTrackingConsent.ts`、`components/privacy/CookieSettingsButton.vue`；Modify `components/layout/AppFooter.vue`、`i18n/locales/en/common.json`、`i18n/locales/ja/common.json`；Create `test/unit/analytics/shopify-privacy.test.ts`、`test/unit/components/privacy/CookieSettingsButton.test.ts`；Create consent template 配置说明于 `docs/analytics/google-tag-manager.md`。

**Interfaces:**

```ts
export interface ShopifyPrivacyController {
  initialize(): Promise<void>
  getPermissions(): PrivacyPermissions
  subscribe(listener: (p: PrivacyPermissions) => void): () => void
  showPreferences(): Promise<void>
  dispose(): void
}
```

`createShopifyPrivacyController` 接收配置及可替换的 script loader/browser API 依赖。`useTrackingConsent` 暴露 readonly 状态、`pending`、`error` 和 `showPreferences`；API 细节不进入 Vue 组件。

- [ ] 写测试：初始化先读取 analytics/marketing/saleOfData Allowed 方法；首次允许无需等事件；事件后重新读取；脚本失败保持 unknown；重复 initialize 只加载一次；dispose 移除监听。
- [ ] Run `pnpm test test/unit/analytics/shopify-privacy.test.ts test/unit/components/privacy/CookieSettingsButton.test.ts` 验证先失败。
- [ ] 包装官方 custom storefront banner/API：从官方文档取得资产地址，初始化时带 public token、`storefrontRootDomain: 'ozero.com'`、实际验证后的 checkout 主机。开发域名按测试配置初始化；若无法共享根域，记录只能验证前端门禁。
- [ ] 使用单一客户端插件初始化 controller；已有偏好只读取，不自动调用 `setTrackingConsent(true)`。事件 `visitorConsentCollected` 触发重新读取；只在顾客交互时保存偏好。
- [ ] 实现页脚入口：英文 `Cookie settings`、日文 `Cookie設定`；错误提示 `Unable to open cookie settings. Please try again.` / `Cookie設定を開けませんでした。もう一度お試しください。`。按钮 loading、防重复、键盘可操作，banner 失败不影响其他 UI。
- [ ] 在 GTM 创建 `OZERO Consent` 自定义模板，字段为 mode（default/update）及四个 consent 字段；权限只授予这四个 consent 类型写入。模板核心代码：

```js
const setDefaultConsentState = require('setDefaultConsentState');
const updateConsentState = require('updateConsentState');
const grant = value => value === 'granted' ? 'granted' : 'denied';
const denied = {
  analytics_storage: 'denied', ad_storage: 'denied',
  ad_user_data: 'denied', ad_personalization: 'denied'
};
if (data.mode === 'default') {
  setDefaultConsentState(denied);
} else {
  updateConsentState({
    analytics_storage: grant(data.analytics_storage),
    ad_storage: grant(data.ad_storage),
    ad_user_data: grant(data.ad_user_data),
    ad_personalization: grant(data.ad_personalization)
  });
}
data.gtmOnSuccess();
```

- [ ] 创建两个模板 tag：default 使用 Consent Initialization；update 使用 Custom Event `ozero_consent_update`，字段读取同名 data layer 字段。模板不设置 require-consent，否则无法处理 denied 更新。
- [ ] 在模板 Tests 中通过 mock `setDefaultConsentState`/`updateConsentState` 验证 default 全拒绝、update 四种组合、非法值回到 denied。文档记录实际模板导出版本。
- [ ] 重跑目标单测；用 Shopify 官方 banner 实际检查 en/ja 和重开设置。对生产敏感请求，仅记录脱敏结论。

**验收：** 只同意 analytics 不开放 Ads；marketing true 但 saleOfData false 不开放广告用户数据/个性化；撤回被 Google 和本项目同时应用。邮件订阅选择不改变这些权限。

## Task 5: GTM 接收端、标签清单与就绪顺序

**Files:** Create `services/analytics/gtm.sink.ts`；Modify `app/plugins/analytics.client.ts`；Create `test/unit/analytics/gtm-sink.test.ts`、`test/unit/analytics/plugin.test.ts`；Update `docs/analytics/google-tag-manager.md`。

**Interfaces:**

```ts
export function createGtmSink(push: (value: Record<string, unknown>) => void): {
  send(event: Ga4Event): void
}
```

- [ ] 写测试：每个 ecommerce 事件前清掉上次 ecommerce；普通 newsletter/search 不能继承 items/value；purchase 禁发；加载错误不会向业务抛异常；重复初始化只有一个 loader。
- [ ] Run `pnpm test test/unit/analytics/gtm-sink.test.ts test/unit/analytics/plugin.test.ts` 验证先失败。
- [ ] 实现 sink 的 dataLayer 命名约定，每次都清理本项目命名空间：

```ts
export function createGtmSink(push: (value: Record<string, unknown>) => void) {
  return {
    send(event: Ga4Event) {
      push({ ecommerce: null, ozero_params: null })
      const { items, value, currency, ...rest } = event.params
      push({
        event: `ozero_${event.name}`,
        ...(Array.isArray(items) ? { ecommerce: { items, value, currency } } : {}),
        ozero_params: rest,
      })
    },
  }
}
```

当事件没有 ecommerce 时不带 items/value/currency。GA4 名称由 GTM 明确映射，不把 `ozero_` 前缀变成业务报表事件名。

- [ ] 插件捕获 `useRuntimeConfig` 和 Nuxt app，先注册 runtime，再订阅 privacy。使用命名插件 `customer-privacy` 和 `analytics`，后者通过 `dependsOn: ['customer-privacy']` 明确初始化顺序。符合主机/环境且至少一个相关权限允许后，使用安装版本的 `useScriptGoogleTagManager` 手动加载（通过其 scriptOptions/trigger 手动模式和 load 接口，实施时检查对应 d.ts），不同时在 `nuxt.config.scripts.registry` 自动加载。
- [ ] consent 模板先 default；app 随后 push `ozero_consent_update`；analytics 允许时 push `ozero_analytics_ready`；marketing 允许时 push `ozero_ads_ready`；最后释放获准后等待中的业务事件。权限发生 false→true 时初始化各自 Google 目的地一次，不每次导航初始化。
- [ ] 加载失败清空获准后的短队列，不阻塞购物。热更新 dispose 取消 sink、privacy listener 和页面 hook；`ozero:track` 只发经过同样清理的事件，生产不开完整 payload 控制台日志。
- [ ] 配置以下 GTM 对象并把实际设置写入文档：

| 对象 | 触发 / 设置 |
|---|---|
| Google tag：GA4 正式/测试数据流 | `ozero_analytics_ready`；`send_page_view=false`；先应用已清理的 page_location/referrer/title；额外要求 analytics_storage |
| Google tag：Ads AW ID | `ozero_ads_ready`；无店面 purchase 转化标签；广告权限检查 |
| Conversion Linker | `ozero_ads_ready`；核对安装后的实际 linker 行为，不从业务代码复制 click ID |
| GA4 手工页面浏览 | `ozero_page_view` → `page_view`，使用 ozero_params 清理后的页面字段 |
| GA4 ecommerce | 严格 allowlist：view_item_list/select_item/view_item/add_to_cart/remove_from_cart/view_cart；映射 ecommerce items/value/currency |
| GA4 search / checkout_redirect / newsletter | 分别映射参数，不用 catch-all 转发任意事件；newsletter 保留 6 个具体名称 |
| Custom dimensions | 仅 locale、country、cart_surface 等低基数参数；不注册 navigationId、transaction_id 为自定义维度 |

- [ ] 所有事件 tag 按 `ozero_params` 显式映射，不能把完整对象作为字符串参数发送；GA4 name 使用有限 Lookup Table。Google tag/事件 tag 启用明确的同意条件。
- [ ] 禁用重复的 GA4 history pageview、自动站内搜索/表单跟踪；检查 Google tag automatic user-data detection 不采集 Nuxt 表单。对已加载标签从公开进入私密路由的自动事件执行网络脱敏验收。
- [ ] 执行目标单测并以测试容器 Preview 检查 Consent → Config → page_view 顺序。只有 dataLayer 数据不算 Google 已收事件。

**验收：** Google 网络请求进入正确流；无双 loader/双 page_view；标签失败、慢加载、阻止脚本不影响网站操作。GTM 预览与正式容器版本分别记录，不把未发布 workspace 当作生产配置。

## Task 6: 页面、商品列表、PDP 与搜索

**Files:** Create `composables/useAnalyticsPage.ts`、`composables/useAnalyticsList.ts`；Modify `app/plugins/analytics.client.ts`、`app/pages/product/[slug].vue`、`app/pages/search/[keyword].vue`、`app/pages/collections/[slug].vue`、`app/pages/index.vue`、`components/product/ProductCard.vue`、`components/product/BestSellerCard.vue`、`components/collection/CollectionGrid.vue`、`components/sections/BestSellersSection.vue`、`components/sections/ProductGridSection.vue`、`components/search/SearchResults.vue`、`components/search/SearchDiscovery.vue`、`components/cart/CartRecommendations.vue`；Create `test/unit/analytics/page-events.test.ts`、`test/unit/analytics/list-events.test.ts`、`test/unit/analytics/search-events.test.ts`。

**Interfaces:**

```ts
export interface AnalyticsListContext { id: string; name: string }
export function useAnalyticsPage(): {
  navigationId: Readonly<Ref<number>>
  context: Readonly<Ref<AnalyticsContext>>
}
export function useAnalyticsList(input: {
  element: Ref<HTMLElement | null>
  product: MaybeRefOrGetter<ProductCard>
  list: MaybeRefOrGetter<AnalyticsListContext | undefined>
  index: MaybeRefOrGetter<number>
}): { select(): void }
```

卡片只接收稳定模型及可选 list/index props，通过 composable 发送本地事件，不发网络请求。无上下文的账户收藏卡片不强行上报营销列表曝光。

- [ ] 写 page tests：SSR + hydration 一次；A→B→A 三次；取消导航零次；只改 title/hash 不增加；后退/前进新增导航；query page 改变是一次导航；私密路由零业务事件。
- [ ] 写 list tests：49% 不发、50% 持续 250ms 一次；离开视口取消定时；横向轮播未见卡片不发；追加页旧卡不重发；撤回同意不发；返回页面可重新曝光。
- [ ] 写 search tests：成功首屏包含空结果发一次；加载更多不重发；旧关键词异步响应不得发；敏感词不发；第一次失败后成功重试只发一次。
- [ ] Run `pnpm test test/unit/analytics/page-events.test.ts test/unit/analytics/list-events.test.ts test/unit/analytics/search-events.test.ts` 验证先失败。
- [ ] 在单一 app 生命周期中实现 navigationId。使用 Nuxt ready/page:finish 和 head 更新后的快照；现有 `useScriptEventPage` 安装版内部还根据 title 去重，不直接依赖它满足本项目口径。所有 callback 检查当前导航序号，过期异步回调丢弃。
- [ ] 增加 analytics 权限 false/unknown→true 的重评估：当前导航尚未记录时发当前 page_view；PDP 尚未记录时发当前 view_item；重新检查当前可见卡片并从零开始计可见时长。沿用该 navigation/list 的去重集合，若撤回后重新同意而该页面已记录则不重复；不补报此前的点击、加购、搜索提交或 newsletter 成功。测试“拒绝时浏览 A，转到 B 后同意”只补 B 的当前视图。
- [ ] 页面发送遵循如下接口用法，业务代码不拼 Google 参数：

```ts
const { track } = useAnalytics()
// Executed only after the current successful navigation is ready.
track('page_view', {})
// Executed only after the current search's first result page is visible.
const term = sanitizeSearchTerm(keyword.value)
if (term) track('search', { searchTerm: term, resultsCount: results.totalCount.value })
```

这里的 keyword/results 使用当前 search 页已存在对象。`page_view` 的 context 由 runtime 注入，不能传 route.fullPath 或 document.title 的原始搜索内容。

- [ ] PDP 在页面层 watch 当前有效商品 + 当前 navigationId；商品加载成功且匹配当前 slug 后 `track('view_item', { currency, items })`。不在 `useProductDetail.fetchById` 埋点，因为购物车换规格也调用它。
- [ ] 为列表传稳定 id：`home_best_sellers`、`home_new_arrivals`、`collection:<slug>`、`search_results`、`search_discovery`、`pdp_related`、`cart_recommendations`；名称为稳定英文，不随标题翻译改变。collection/search 的排序筛选变化创建新的列表视图键。
- [ ] ProductCard 与 BestSellerCard 在真实商品链接上绑定 select，快捷加购按钮不绑定。IntersectionObserver 在客户端连接并在 unmount 清理；同列表同商品去重，单条 list 事件最多 20 个 items，以微批合并同帧曝光。
- [ ] 若 Task 1 的映射依赖具体变体，补稳定 analytics variant 字段和 adapter 测试；只暴露确知与展示价对应的变体。不能为低价卡片随意选第一变体。
- [ ] 重跑三组测试及已有 `ProductCard`、搜索、collection 测试。

**验收：** 首屏和 SPA 同口径；页面 fetch/组件重复渲染不放大计数；首页两种卡片均覆盖；移动轮播和追加分页可验证。

## Task 7: 购物车确认事件、视图与结账跳转

**Files:** Create `services/analytics/cart-events.ts`；Modify `stores/cart.ts`、`composables/useCart.ts`、`app/pages/cart.vue`、`components/cart/CartDrawer.vue`；Create `test/unit/analytics/cart-events.test.ts`、`test/unit/stores/cart.analytics.test.ts`；Modify `test/unit/composables/useCart.checkout.test.ts`。

**Interfaces:**

```ts
export interface CartMutationIntent {
  type: 'add' | 'quantity' | 'remove' | 'replace'
  variantIds: string[]
}
export function buildCartMutationEvents(input: {
  before: readonly CartItem[]
  after: readonly CartItem[]
  intent: CartMutationIntent
}): AnalyticsEvent[]
```

- [ ] 写纯函数测试：同 variant 跨多行聚合；增加 1→3 发数量 2；减少 3→1 发数量 2；换规格发旧规格 remove + 新规格 add；无变化不发；非意图商品的库存调整不发；混币种拒绝。
- [ ] 写 store 回归：请求失败不发；过期 generation 不发；同 pending add Promise 两个调用只发一次；快速连续改量按已确认快照计数；刷新/reconcile/切市场/登录身份变化不产生加购。
- [ ] Run `pnpm test test/unit/analytics/cart-events.test.ts test/unit/stores/cart.analytics.test.ts test/unit/composables/useCart.checkout.test.ts` 验证先失败。
- [ ] 在 store 内维护仅用于计算的最后确认快照（非持久化新 store）。`replaceFromShopify` 更新该快照但本身不发事件；显式 mutation 的队列执行前取快照，响应通过现有 generation/cart/market 检查后计算变化。
- [ ] `addShopifyItem` 的事件位于共用 operation 内，不能放在每个调用者的 `.then`。`changeLine` 只有 confirmed true 才发；`queueCartWrite` 增加可选 mutation intent，数量变更/旧移除接口也覆盖。保持现有公开 action 返回值，不为分析重构业务队列。
- [ ] 纯函数示例用例（实现的输出也只包含意图商品）：

```ts
import { expect, it } from 'vitest'
import { buildCartMutationEvents } from '../../../services/analytics/cart-events'
import type { CartItem } from '../../../types/cart'
it('counts confirmed quantity delta rather than the whole cart', () => {
  const line: CartItem = {
    id: 'gid://shopify/CartLine/1', productId: 'gid://shopify/Product/10',
    skuId: 'gid://shopify/ProductVariant/20', title: 'Winter gloves',
    quantity: 1, price: 19.95, currency: 'USD', image: '', variant: 'Black / M',
  }
  const events = buildCartMutationEvents({
    before: [line], after: [{ ...line, quantity: 3 }],
    intent: { type: 'quantity', variantIds: [line.skuId] },
  })
  expect(events).toHaveLength(1)
  expect(events[0]?.name).toBe('add_to_cart')
  expect(events[0]?.payload.items).toEqual([
    expect.objectContaining({ variantId: line.skuId, quantity: 2, price: 19.95 }),
  ])
})
```

- [ ] 购物车页首次准备就绪发送一次 view_cart；抽屉每次 false→true 后首次稳定非空快照发送一次，带 `cartSurface: 'page' | 'drawer'`；后台刷新或抽屉一直开着的加购不再触发 view_cart。
- [ ] `proceedToCheckout` 保留原安全顺序，在 replaceFromShopify 后、现有 navigateTo 前发 `checkout_redirect`；只附 items/currency，不能附 result.checkoutUrl/cartId。不得等待 Google callback 才跳转。
- [ ] 结账回归断言 preview、写入失败、市场改变、服务端拒绝均无 checkout_redirect；成功仅一次；绝不发 begin_checkout/purchase；analytics 抛错时 navigateTo 仍执行。
- [ ] 执行目标测试与原购物车、换规格、结账身份回归。

**验收：** 后端成功与埋点一致；数字差量准确；营销追踪不会改变已存在的身份/库存/结账保护。

## Task 8: 保留并规范 Newsletter 事件

**Files:** Modify `composables/useNewsletterPopup.ts`、`components/marketing/NewsletterPopup.vue`；Update `docs/newsletter-discount-popup.md`、`docs/analytics/event-catalog.md`；Modify `test/unit/components/marketing/NewsletterPopup.test.ts`；Create `test/unit/analytics/newsletter-events.test.ts`。

**Interfaces:** 继续使用 6 个既有事件名；payload 白名单 `trigger`、`offerCode`、`offerLabel`，页面信息由 runtime 补齐。`visitorId` 不再上传。

- [ ] 写测试覆盖 success 只在 subscribe 成功之后、校验失败没有 submit、接口失败只有 error、复制失败没有 coupon_copy、拒绝 analytics 不发往 Google。
- [ ] Run `pnpm test test/unit/analytics/newsletter-events.test.ts test/unit/components/marketing/NewsletterPopup.test.ts` 验证新回归先失败。
- [ ] 保留组件已有触发时机，删除原始 fullPath/visitorId 的上传依赖；adapter 丢弃任意 email/phone/token。不要把 success 改成 GA4 sign_up，订阅不代表创建账号。
- [ ] 在 GA4 设置文档中将 `newsletter_popup_success` 列为可选关键事件，不设 Ads 主要目标。
- [ ] 更新旧 newsletter 文档的埋点章节，明确 Tarbo SaveAccessLog 已移除，指向新事件表；不复活历史接口计划。
- [ ] 重跑目标测试及现有弹窗 composable 测试。

**验收：** 弹窗功能不变，追踪不能泄漏用户提交邮箱，邮件订阅 consent 与统计 consent 独立。

## Task 9: 本地、测试容器和安全回归（G1/G2）

**Files:** Create/Update `docs/analytics/verification.md`；按发现修正 Task 2–8 范围内代码和测试，不新增无关测试架构。

**Interfaces:** Produces 测试结果、容器版本和已脱敏请求证据供 Task 10 使用。

- [ ] Run `pnpm test --maxWorkers=4`；失败需区分新问题与基线，并修复本任务引入的问题。引用执行时实际数量，不复制历史文档的通过数。
- [ ] Run `pnpm typecheck`。
- [ ] Run `pnpm build:dev`，检查构建未因无 Google ID/private token 缺失而失败。
- [ ] Run 修改范围 ESLint；涉及词典运行 `pnpm i18n:check`；Run `git diff --check`。
- [ ] 使用测试容器 + 测试 GA4，通过 GTM Preview / Tag Assistant / GA4 DebugView 完成下表；同一事件同时记录 dataLayer 与 Google 收到的证据。

| 场景 | 预期 |
|---|---|
| 新访客未选择 / 全拒绝 | 按 Shopify policy 拒绝的处理不发送；无 analytics 队列回放 |
| 仅 analytics / 全允许 / 撤回 | 权限映射正确；撤回后不再发业务事件 |
| 脚本加载超时、广告拦截、Cookie 存储异常 | 网站可浏览、可加购、可结账 |
| SSR 首屏 → PLP → PDP → 返回、刷新 | 无双 page_view，合法重新访问会计数 |
| 搜索零结果、敏感词、分页和过期响应 | 口径与 Task 6 一致 |
| 首页轮播/列表分页/移动端可见性 | 只计可见卡片，不把隐藏商品都报曝光 |
| 快捷加购、PDP、数量增减、换规格、失败重试 | 仅确认差量，来源不同也不重复 |
| 购物车抽屉反复开关 | 每次打开一次 view_cart；持续打开不随同步重发 |
| 账户、OAuth、访客订单查询、支付结果、商家嵌入页 | 业务事件禁发；自动事件也无原始敏感 URL/表单信息 |
| 英文 USD / 日文 JPY | 币种与金额正确；日文不强制新增结账能力 |
| 热更新/插件重装 | 一次动作一次请求 |
| 开关关闭、非允许域名、测试生产构建 | 不连接生产 Google 目的地 |

- [ ] 用包含合成邮箱、令牌和 cart secret 的测试 URL/表单检查出站参数；网络证据只记录“检测为零”及字段名，不把原始敏感请求提交进仓库。
- [ ] 分别检查冷启动、SPA 私密页面切换和直接访问私密页面，避免只测试业务 event 就漏掉 Google 自动 user_engagement 等请求。
- [ ] 记录桌面 Chrome、移动浏览器视口以及 Safari 的一次代表性流程；广告拦截导致的缺失记录为能力边界，不绕过用户选择。

**验收：** G1/G2 表内每项有日期、环境、版本、结果；只跑单测不能标记 G2 完成。此阶段可在正式域名迁移前完成，但不证明全链路归因。

## Task 10: 正式域名、官方购买与归因验收（G3）

**Files:** Update `docs/analytics/shopify-google-setup.md`、`docs/analytics/verification.md`。只有验证需要且有官方依据时才修改现有 checkout 跳转；变更需追加针对性设计和安全回归。

**Interfaces:** Consumes Task 1 的目的地/身份规则和 G2 证据；Produces G3 的真实通过或明确失败结论。

- [ ] 运营完成域名迁移：apex `ozero.com` 指向 Nuxt，checkout 绑定 Shopify，`www.ozero.com` 永久重定向到 apex；核验 TLS、回调与 Origin。永久 myshopify API 域名保持原用途，不改成店面域名。
- [ ] 从实际 Shopify 返回的 checkoutUrl 核验主机；只有确有需要才设置 `NUXT_SHOPIFY_CHECKOUT_ALLOWED_HOSTS=checkout.ozero.com`。不使用通配域名，不自行替换 URL 主机。
- [ ] 更新部署环境 `NUXT_PUBLIC_SITE_URL=https://ozero.com`、privacy 根域/结账域配置；核对 trusted buyer IP 与客户登录回调仍正确。
- [ ] 两端连接同一正式 GA4 Web stream；配置 GA4 domain measurement 为实际 apex/checkout 主机。检查 Google tag ID、cookie domain 和重定向；归因测试前关闭会干扰证据的本机排除过滤器，记录恢复步骤。
- [ ] 带正常测试 UTM 的落地进入 apex `ozero.com`，按同意 → 浏览 → 加购 → 结账流程，比较跳转前后 client_id/session_id 是否延续、来源是否保持。不得伪造 gclid；Ads 点击归因需真实受控点击，未授权则记为尚未验收。
- [ ] 验证当前 `navigateTo` 的程序化路径。若同根域 Cookie 已正确共享，不新增 URL 装饰代码；若需要 linker，采用当前官方支持方式并核验 `_gl` 到达目标。禁止私有 Google API、把任意 query 复制进 checkout、修改 secret 参数。
- [ ] 全链路 consent 验证：允许、拒绝、analytics-only、撤回各一次；apex 店面的选择在 checkout 得到一致处理。临时跨根域测试不得代替此项。
- [ ] 在运营批准的测试支付条件下完成一笔 US/USD 订单；记录后台订单参考、官方 transaction_id 的映射、商品 ID、数量、折扣后 value、tax/shipping/currency 和 GA4 purchase 次数。不把截图里的客户数据或私密状态页链接入库。
- [ ] 刷新感谢页、打开订单状态、返回本地 payment/success、重复订单查询；验证本项目不额外发 purchase，Google 最终交易计数未增加。GA4 transaction_id 去重不等于多个 Ads conversion action 自动去重。
- [ ] 检查常规结账及店铺实际启用的 Shop Pay/PayPal 路径。某条未启用标为不适用；跳过中间步骤不伪造 shipping/payment 事件。
- [ ] Ads 中确认只有官方应用 purchase 是主要目标；核对账号默认目标及每个活动自定义目标。加购/订阅不作为订单 ROAS 分母。增强型转化在官方应用中检查设置与诊断，不由 Nuxt 抓邮箱。
- [ ] 记录 UTM 归因已验证与 Ads 真实点击归因是否验证为不同结果。等待平台正常处理时间后检查诊断；没有真实广告点击时不能声称一次测试购买已被归因为广告转化。

**失败处理：** 若 client/session 或来源断裂，保留真实失败证据，修正域名/consent/标签后重测。仍失败则 G3 不通过；不得临时追加第二套 purchase 或 MP 请求掩盖问题。店面统计可以单独交付，归因不能标为完成。

## Task 11: 报表、发布和运维交接（G4）

**Files:** Create/Update `docs/analytics/event-catalog.md`、`docs/analytics/operations.md`、`docs/analytics/verification.md`；Modify `README.md` 和本计划状态。

**Interfaces:** Produces 可维护的事件目录、GTM 发布版本、实际生效配置位置、报告口径和回滚步骤。

- [ ] 在 GA4 建立 session source/medium/campaign 获客视图、device/category + locale/country 对比、购物漏斗、商品表现和订阅漏斗。漏斗主链使用 view_item → add_to_cart → begin_checkout → purchase；`checkout_redirect` 只诊断跳转损失。
- [ ] 定义财务对照：GA4 purchase revenue 与 Shopify 折扣后商品收入比较，税/运费单独对照；退款、取消、未付款订单与 Ads 归因窗口差异单列。首期没有退款回传，报表不能称净收入/利润。
- [ ] 定义前 7 天检查：已同意样本中 page_view 重复、事件量异常、购买 transaction_id 重复、currency/金额、self-referral、Ads 诊断。只比较相同时间区间、时区与订单状态；不要求三个平台数字完全相同。
- [ ] 记录 G0–G3 证据、最终 GTM 容器版本、GA4/Ads 目的地的公开 ID 和配置负责人。验证文件中不写真实客户数据、token、完整 checkoutUrl。
- [ ] 先完成待发布的具体代码/容器配置与验证，再按用户授权安排部署与 GTM 发布；只有实际发布并核验后才把状态改为“已上线”。本计划本身不授权生产写操作或广告预算。
- [ ] 演练回滚：设置 `NUXT_PUBLIC_ANALYTICS_ENABLED=false` 并按部署方式重启/重部署以停止店面 tracking；GTM 恢复上一版本；Shopify 官方测量独立处理，不能以店面开关已关闭推断购买也关闭。任何回滚都不得恢复 Tarbo 日志或旧支付路径。
- [ ] 发布后复查 checkout URL 校验、登录身份延续和购物操作；追踪回滚不应破坏商城功能。
- [ ] README 用“实现完成 / 后台待配置 / 正式归因待验收 / 已上线”的实际状态，链接事件表、后台步骤和验收文档。历史 newsletter 埋点说明与新架构保持一致。
- [ ] 如需提交，逐个列出本任务修改文件并审查 diff；不 `git add .`，不混入当前工作区其他功能改动。提交前运行项目要求的检查。

**完成定义：** G0–G4 全部通过才可称“GA4 + Google Ads 全链路已完成”。如果仍等待域名、账号或真实订单，明确已完成代码范围和未通过的关卡，不把计划复选框当作运行证据。

## 2. 工作量与依赖预估

这是排期估算，不是固定工期或已完成承诺。

| 工作包 | 预估工程时间 | 外部依赖 |
|---|---|---|
| Task 1 盘点与样本 | 0.5–1 天 | 账号访问、测试结账条件 |
| Task 2–5 契约、隐私、runtime、GTM | 2–3 天 | public token、测试容器 |
| Task 6–8 店面业务事件 | 2–3 天 | 商品标识契约 |
| Task 9 回归与测试流验收 | 1–2 天 | 可访问测试入口 |
| Task 10–11 正式归因与交接 | 1–2 天 | 域名绑定、后台权限、测试订单与数据处理等待 |

域名迁移、Google 数据处理、账号开通的等待不包含在工程时间内。跨域或商品 ID 契约出现平台限制时，在 G0/G3 报告问题并调整范围，不把不确定实现硬塞进既定工期。

## 3. 计划自审

- [x] 已确认范围、现有代码、外部账号状态与假设分开记录。
- [x] Nuxt 与 Shopify 每个关键事件有唯一责任端，checkout_redirect 不冒充 begin_checkout。
- [x] 商品 ID 以官方应用样本核验；金额、币种、变更差量、退款边界有定义。
- [x] 同意初始读取、更新、撤回、GPC/数据共享权限与跨根域限制有任务。
- [x] SSR/SPA、热更新、懒加载/排队、重复请求、失败/过期响应有测试任务。
- [x] 页面 URL、搜索词、订单/身份/购物车能力链接与 Google 自动事件有泄漏验收。
- [x] 测试流隔离没有假定 Shopify 应用会自动随 Nuxt 配置变化。
- [x] 所有本期 Google 能力有配置与验证步骤；Meta、原生 Shopify Analytics、服务端补报明确独立。
- [x] 域名就绪前后、代码完成与外部验收、发布与回滚分别定义。
- [x] 本次只新增/更新计划文档和 README 入口，没有开始实现业务代码。
