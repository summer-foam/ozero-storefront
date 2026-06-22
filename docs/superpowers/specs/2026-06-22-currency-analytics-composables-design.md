# useCurrency & useAnalytics — 生产级实现设计

**日期**: 2026-06-22
**状态**: 已批准，待出实现计划
**范围**: 把两个占位 composable（`useCurrency`、`useAnalytics`）按行业规范实现，并改造现有价格展示组件。

---

## 1. 背景与现状

两个 composable 当前为占位骨架，且无任何生产调用方：

- `composables/useCurrency.ts` — 仅一个固定 `'USD'` 的 `useState`，无任何格式化逻辑。
- `composables/useAnalytics.ts` — 仅 `window.dispatchEvent('ozero:track')`，无消费端、无真实上报。
- `utils/price.ts` — 三行占位 `formatPrice`（`Intl.NumberFormat('en-US')`），**零生产调用方**（仅被单测引用）。
- 价格展示组件（`ProductCard.vue` / `NewArrivalCard.vue` / `BestSellerCard.vue`）当前**裸拼** `{{ product.currency }} {{ product.price }}`，未走任何格式化。

相关既有资产（复用，不重造）：
- 后端每个商品/SKU 自带币种，adapter 已映射为 `product.currency`（来自 `currencyName`，如 HKD/EUR/USD 混合）+ `currencySign`。
- `composables/useVisitorId.ts`（cookie UUID）、`stores/visitor.ts`。
- 后端埋点接口 `POST /api/accessLog/SaveAccessLog`（✅ live-verified、fire-and-forget）：
  字段 `contents`(string) / `behavior`(int，如商品详情=3) / `behaviorType`(int，browse=0 / operation=1) / `targetId`(int，商品页=productId，其余=0)。

## 2. 已确认的设计决策

1. **useCurrency** = 全局响应式币种 + `format()`，**无汇率换算**（币种来自后端字段）。要求**生产级严谨**实现，重写 `utils/price.ts` 占位核心。
2. **useAnalytics** = 可插拔 sink 架构；Phase 1 接 `SaveAccessLog`，预留 GA4/GTM sink（TODO）。
3. 现有三个价格卡片组件**本次一并改造**为统一 `format()`。

---

## 3. Section A — useCurrency（生产级）

三层结构：**纯格式化核心**（可缓存、可测）→ **币种配置**（单一来源）→ **响应式 composable**。

```
utils/price.ts  (纯函数核心, 重写)
  ├─ getFormatter(currency, locale)        记忆化 Intl.NumberFormat 实例
  ├─ formatPrice(amount, currency?, { locale?, fallback? })
  └─ formatPriceParts(amount, currency?, opts)   formatToParts → {symbol, value, ...}
            ▲
composables/useCurrency.ts  (响应式包装)
  ├─ currency = useState + cookie 持久化   （给 Phase 2 切换器）
  ├─ format(amount, currencyOverride?)
  ├─ formatParts(amount, currencyOverride?)
  └─ setCurrency(code)
```

### 3.1 纯核心 `formatPrice` 的严谨要求

| 关注点 | 处理 |
|---|---|
| 输入鲁棒性 | `amount: number \| string \| null \| undefined`；`Number()` 强转；非有限值/`NaN` → 返回 `fallback`（默认 `'—'`） |
| 每币种小数位 | **不硬编码 2 位**，交给 Intl 按币种决定（JPY/KRW=0、USD/HKD=2、KWD=3） |
| 非法币种码 | `Intl` 抛错时 `try/catch` 降级为 `"<CODE> 380.00"`，不崩溃 |
| 币种码归一 | `trim().toUpperCase()`；空值回退默认币种 `'USD'` |
| 性能 | `Intl.NumberFormat` 实例按 `(locale, currency)` 记忆化缓存（构造较贵，PLP 列表热路径复用） |
| locale | 作为参数，默认 `'en-US'`（Phase 1 已定），不写死在函数内部 |
| 符号/数字分排 | `formatPriceParts` 用 `formatToParts` 暴露 `{ symbol, integer, fraction, value }`，供卡片"小符号/大数字"排版 |

### 3.2 币种范围与单位假设

- 接受后端给的**任意合法 ISO-4217 码**（backend-driven，每商品自带）；非法码走降级。
- 另留 `SUPPORTED_CURRENCIES` 常量给未来切换器。
- **金额单位假设为主单位**（后端 `sellingPrice: 380` = HKD 380，非分），不做 ×/÷100。
  > ⚠️ 待 live 复核：确认后端无以"分"为单位返回的场景；若有需在 adapter 层归一，不在格式化层处理。

### 3.3 composable 行为

- `currency`：`useState('currency', () => 'USD')`，并与 cookie 同步以便跨请求/会话持久化（参考 `useVisitorId` 的 `useCookie` 用法）。
- `format(amount, currencyOverride?)`：`currencyOverride ?? currency.value` → 调 `formatPrice`。
- `formatParts(...)`：同上，走 `formatPriceParts`。
- `setCurrency(code)`：归一后写入 `currency`（供 Phase 2 切换器）。

### 3.4 测试（纯核心层为主，符合 testing-roadmap）

- 多币种小数位：USD 2 位 / JPY 0 位 / KWD 3 位。
- 输入边界：字符串、`null`、`undefined`、`NaN`、负数、`0` → 各自预期。
- 非法币种码降级。
- `formatPriceParts` 结构正确。
- 记忆化：同参返回同一 formatter 实例。
- `useCurrency`：`format`/`setCurrency` 绑定全局态正确。

---

## 4. Section B — useAnalytics（可插拔埋点）

可插拔 sink 架构；事件名→后端行为码的映射放在 **adapter 层**（符合"字段归一化只在 adapter"约定）。

```
useAnalytics().track(name, payload)
        │  构造 AnalyticsEvent { name, payload }
        ▼
   sinks registry  (app/plugins/analytics.client.ts 注册)
        ├─ accessLogSink ──→ adapter 映射 → POST /api/accessLog/SaveAccessLog   (Phase 1 真实落地)
        ├─ eventBusSink  ──→ window dispatch 'ozero:track'                      (保留, 解耦/调试监听)
        └─ ga4Sink (TODO Phase 2 占位)
```

### 4.1 模块

- `types/analytics.ts`：
  - `AnalyticsEvent { name: string; payload: Record<string, unknown> }`
  - `AnalyticsSink { send(e: AnalyticsEvent): void }`
  - 事件名常量（如 `VIEW_PRODUCT`），及到后端码的映射类型。
- `services/adapters/analytics.adapter.ts`：事件名 + payload → `{ contents, behavior, behaviorType, targetId }`。
  - 已知码：商品详情 `behavior=3, behaviorType=0(browse), targetId=productId`。
  - 未知码：留 TODO；提供**通用逃逸**——caller 可在 payload 直接传 `{ behavior, behaviorType, targetId, contents }` 原始码。
- `services/api/analytics.ts`：`createApiClient` 包装 `POST /api/accessLog/SaveAccessLog`。
- `app/plugins/analytics.client.ts`：注册 `accessLogSink` + `eventBusSink`；GA4 sink 留 TODO 占位。
- `composables/useAnalytics.ts`：`track(name, payload)` 构造事件并扇出到已注册 sinks。

### 4.2 严谨/容错要求

- **Fire-and-forget**：每个 sink 包 `try/catch`，失败仅 dev 告警，**绝不阻塞 UI**。
- 网络 sink 仅在 `import.meta.client` 执行；SSR 侧 `track` 不发网络。
- 访客标识复用 `useVisitorId`。
  > ⚠️ 待 live 复核：`SaveAccessLog` 的 Bearer 对游客是否必需（folder 级提示，未必准）；游客无 token 时的行为留 TODO。

### 4.3 测试

- `analytics.adapter.test.ts`：已知事件名 → 正确后端码；通用逃逸透传；未知事件名的默认行为。
- sink 容错：单 sink 抛错不影响其它 sink / 不抛到调用方（可对 registry 做轻量单测）。

---

## 5. Section C — 组件改造

`ProductCard.vue` / `NewArrivalCard.vue` / `BestSellerCard.vue`：

```diff
- {{ product.currency }} {{ product.price }}
+ {{ format(product.price, product.currency) }}
```

`format` 来自 `useCurrency()`（自动导入）。其它出现裸拼价格的展示点一并排查替换。

---

## 6. 文件清单

| 动作 | 文件 |
|---|---|
| 改（占位→生产级） | `utils/price.ts` |
| 改 | `composables/useCurrency.ts`、`composables/useAnalytics.ts` |
| 新增 | `types/analytics.ts`、`services/adapters/analytics.adapter.ts`、`services/api/analytics.ts`、`app/plugins/analytics.client.ts` |
| 组件改造 | `components/product/ProductCard.vue`、`components/product/NewArrivalCard.vue`、`components/product/BestSellerCard.vue` |
| 测试 | 扩展 `test/unit/utils/price.test.ts`；新增 `test/unit/composables/useCurrency.test.ts`、`test/unit/adapters/analytics.adapter.test.ts` |

**质量门**：`pnpm test` 全绿 + `pnpm build:dev` 通过。

---

## 7. Section D — Subagent 执行编排

按依赖分波派 subagent：

- **第 1 波（无依赖，并行）**
  - `utils/price.ts` 生产级核心 + 扩展 price 单测
  - `types/analytics.ts`
  - `services/api/analytics.ts`
- **第 2 波（依赖第 1 波，并行）**
  - `composables/useCurrency.ts` + `useCurrency.test.ts`
  - `services/adapters/analytics.adapter.ts` + `analytics.adapter.test.ts`
  - `composables/useAnalytics.ts` + `app/plugins/analytics.client.ts`
- **第 3 波（依赖前两波）**
  - 三个价格组件改造
- **收尾**
  - `pnpm test` + `pnpm build:dev` 验证；裸拼价格点全量排查。

---

## 8. 非目标（YAGNI）

- 汇率换算 / 多币种价格转换（Phase 2 切换器）。
- 真实 GA4/GTM 接入（仅留 sink 占位 + TODO）。
- locale 全局响应式（Phase 1 固定 `'en-US'`，仅作参数）。
- 金额分单位处理（假设主单位，待 live 复核）。
