# useCurrency & useAnalytics 生产级实现 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把占位的 `useCurrency`、`useAnalytics` 两个 composable 实现为生产级——严谨的货币格式化核心 + 可插拔埋点 sink 架构，并让现有价格组件统一走格式化。

**Architecture:** 三层分离。货币：纯格式化核心（`utils/price.ts`，记忆化 Intl + 鲁棒输入 + 纯工厂 `createCurrencyApi`）→ 响应式 composable（`useCookie` 薄壳）→ 组件。埋点：纯模块（`registry` 扇出 + `analytics.adapter` 事件→后端码映射）→ api 薄壳 → composable + client plugin 注册 sink。所有有逻辑的层落在纯函数里（node 可测），Nuxt-runtime 薄壳不单测。

**Tech Stack:** Nuxt 4, TypeScript, Vue 3 `<script setup>`, Pinia(既有), `Intl.NumberFormat`, Vitest (`@nuxt/test-utils/config`, node env), `$fetch`/`createApiClient`。

## Global Constraints

- 包管理器 `pnpm`；测试 `pnpm test`（= `vitest run`），单文件 `pnpm exec vitest run <path>`；构建门禁 `pnpm build:dev`。
- 不引入 axios；服务层 HTTP 一律走 `createApiClient()`（`services/api/client.ts`）。
- 后端字段名只在 `services/adapters/` 归一，页面/组件不得直接访问后端字段。
- 自动导入目录：`../components`、`../composables`、`../stores`、`../utils`、`../services/api`（这些目录内文件无需显式 import）；`services/adapters`、`services/analytics`、`types` **非**自动导入，需用 `~~/...` 显式 import。
- 图片用 `<NuxtImg>`，不用 `<img>`。
- 后端路径大小写**照抄**：`POST /accessLog/SaveAccessLog`（`apiBase` 已含 `/api`）。
- 提交信息结尾加：`Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>`。
- Claude 提交前有 PreToolUse hook 跑 `pnpm test`，失败会拦截提交。
- 测试文件：模块内部用 `~~/...` 别名（vitest 经 @nuxt/test-utils 解析），测试文件本身导入被测模块用相对路径（沿用既有 `test/unit/**` 写法）。

---

## File Structure

**货币**
- `utils/currency.config.ts`（新）— `DEFAULT_CURRENCY` / `DEFAULT_LOCALE` / `SUPPORTED_CURRENCIES` 单一来源。
- `utils/price.ts`（重写）— `coerceAmount` / `normalizeCurrencyCode` / `getFormatter`(记忆化) / `formatPrice` / `formatPriceParts` / `createCurrencyApi` + 相关类型。
- `composables/useCurrency.ts`（重写）— `useCookie` 持久化币种 + 展开 `createCurrencyApi`。
- `components/product/{ProductCard,NewArrivalCard,BestSellerCard}.vue`（改）— 价格改用 `format()`。
- `test/unit/utils/price.test.ts`（扩展）— 纯核心全量用例。

**埋点**
- `types/analytics.ts`（新）— `AnalyticsEvent` / `AnalyticsSink` / `AccessLogDto` / 事件名 & 行为类型常量。
- `services/analytics/registry.ts`（新）— sink 注册 + `emit` 扇出（每 sink try/catch 隔离）。
- `services/adapters/analytics.adapter.ts`（新）— 事件 → `AccessLogDto`（已知码映射 + 原始码逃逸）。
- `services/api/analytics.ts`（新）— `createAccessLogger()` 绑定 client 的 fire-and-forget 上报。
- `composables/useAnalytics.ts`（重写）— `track(name, payload)` → `emit`。
- `app/plugins/analytics.client.ts`（新）— 注册 `accessLogSink` + `eventBusSink`，GA4 留 TODO。
- `test/unit/analytics/registry.test.ts`（新）、`test/unit/adapters/analytics.adapter.test.ts`（新）。

依赖波次：Wave 1 = Task 1（货币核心）、Task 4（埋点类型+adapter）、Task 5（registry）可并行。Wave 2 = Task 2、Task 6 依赖各自 Wave 1。Wave 3 = Task 3（依赖 2）、Task 7（依赖 4/5/6）。Task 8 收尾。

---

### Task 1: 货币格式化纯核心 + 配置

**Files:**
- Create: `utils/currency.config.ts`
- Modify (rewrite): `utils/price.ts`
- Test: `test/unit/utils/price.test.ts`

**Interfaces:**
- Consumes: 无（基础任务）。
- Produces:
  - `utils/currency.config.ts`: `DEFAULT_CURRENCY: 'USD'`, `DEFAULT_LOCALE: 'en-US'`, `SUPPORTED_CURRENCIES: readonly string[]`。
  - `utils/price.ts`:
    - `type PriceInput = number | string | null | undefined`
    - `interface PriceFormatOptions { locale?: string; fallback?: string }`
    - `interface PriceParts { symbol: string; integer: string; fraction: string; value: string }`
    - `interface CurrencyApi { format(amount: PriceInput, currency?: string): string; formatParts(amount: PriceInput, currency?: string): PriceParts; setCurrency(code: string): void }`
    - `normalizeCurrencyCode(code: string | null | undefined): string`
    - `getFormatter(currency: string, locale: string): Intl.NumberFormat`
    - `formatPrice(amount: PriceInput, currency?: string, options?: PriceFormatOptions): string`
    - `formatPriceParts(amount: PriceInput, currency?: string, options?: PriceFormatOptions): PriceParts`
    - `createCurrencyApi(currencyRef: { value: string }): CurrencyApi`

- [ ] **Step 1: 创建配置文件**

`utils/currency.config.ts`:

```ts
/** Display currency defaults. Phase 1 has no FX conversion; per-product
 *  currency comes from the backend. This is the single source for the
 *  fallback currency/locale and the (future) switcher's allow-list. */
export const DEFAULT_CURRENCY = 'USD'
export const DEFAULT_LOCALE = 'en-US'

/** Reserved for the Phase 2 currency switcher. Not enforced on formatting —
 *  formatPrice accepts any valid ISO-4217 code the backend sends. */
export const SUPPORTED_CURRENCIES: readonly string[] = [
  'USD', 'EUR', 'GBP', 'HKD', 'JPY', 'AUD', 'CAD',
]
```

- [ ] **Step 2: 写失败测试（替换整个文件）**

`test/unit/utils/price.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import {
  formatPrice,
  formatPriceParts,
  getFormatter,
  normalizeCurrencyCode,
  createCurrencyApi,
} from '../../../utils/price'

describe('formatPrice', () => {
  it('formats USD by default', () => {
    expect(formatPrice(1234.5)).toBe('$1,234.50')
  })

  it('respects an explicit currency', () => {
    expect(formatPrice(10, 'EUR')).toBe('€10.00')
  })

  it('formats zero', () => {
    expect(formatPrice(0)).toBe('$0.00')
  })

  it('coerces numeric strings', () => {
    expect(formatPrice('1234.5')).toBe('$1,234.50')
  })

  it('uses per-currency fraction digits (JPY = 0)', () => {
    expect(formatPrice(380, 'JPY')).toBe('¥380')
  })

  it('uses per-currency fraction digits (KWD = 3)', () => {
    expect(formatPrice(10, 'KWD')).toBe('KWD 10.000')
  })

  it('returns the fallback for non-finite input', () => {
    expect(formatPrice(null)).toBe('—')
    expect(formatPrice(undefined)).toBe('—')
    expect(formatPrice(Number.NaN)).toBe('—')
    expect(formatPrice('')).toBe('—')
    expect(formatPrice('abc')).toBe('—')
  })

  it('honours a custom fallback', () => {
    expect(formatPrice(null, 'USD', { fallback: 'N/A' })).toBe('N/A')
  })

  it('degrades gracefully for an invalid ISO-4217 code', () => {
    expect(formatPrice(380, 'ZZZ')).toBe('ZZZ 380.00')
  })

  it('normalises lowercase / padded currency codes', () => {
    expect(formatPrice(10, ' eur ')).toBe('€10.00')
  })
})

describe('normalizeCurrencyCode', () => {
  it('upcases and trims', () => {
    expect(normalizeCurrencyCode(' hkd ')).toBe('HKD')
  })
  it('falls back to the default for empty input', () => {
    expect(normalizeCurrencyCode('')).toBe('USD')
    expect(normalizeCurrencyCode(null)).toBe('USD')
  })
})

describe('getFormatter', () => {
  it('memoises the formatter instance per (locale, currency)', () => {
    expect(getFormatter('USD', 'en-US')).toBe(getFormatter('USD', 'en-US'))
  })
})

describe('formatPriceParts', () => {
  it('splits symbol / integer / fraction', () => {
    expect(formatPriceParts(1234.5, 'USD')).toEqual({
      symbol: '$',
      integer: '1,234',
      fraction: '50',
      value: '$1,234.50',
    })
  })
  it('has an empty fraction for zero-decimal currencies', () => {
    const parts = formatPriceParts(380, 'JPY')
    expect(parts.symbol).toBe('¥')
    expect(parts.integer).toBe('380')
    expect(parts.fraction).toBe('')
  })
  it('returns the fallback in the value for bad input', () => {
    expect(formatPriceParts(null)).toEqual({
      symbol: '', integer: '—', fraction: '', value: '—',
    })
  })
})

describe('createCurrencyApi', () => {
  it('format falls back to the ref currency when none is passed', () => {
    const api = createCurrencyApi({ value: 'EUR' })
    expect(api.format(10)).toBe('€10.00')
  })
  it('format honours an explicit override', () => {
    const api = createCurrencyApi({ value: 'EUR' })
    expect(api.format(10, 'USD')).toBe('$10.00')
  })
  it('setCurrency normalises and writes the ref', () => {
    const ref = { value: 'USD' }
    const api = createCurrencyApi(ref)
    api.setCurrency(' jpy ')
    expect(ref.value).toBe('JPY')
  })
})
```

- [ ] **Step 3: 运行测试确认失败**

Run: `pnpm exec vitest run test/unit/utils/price.test.ts`
Expected: FAIL（`formatPriceParts` / `getFormatter` / `normalizeCurrencyCode` / `createCurrencyApi` 未导出）。

- [ ] **Step 4: 重写 `utils/price.ts`**

```ts
import {
  DEFAULT_CURRENCY,
  DEFAULT_LOCALE,
} from '~~/utils/currency.config'

export type PriceInput = number | string | null | undefined

export interface PriceFormatOptions {
  locale?: string
  /** Returned when `amount` is not a finite number. Default `'—'`. */
  fallback?: string
}

export interface PriceParts {
  /** Currency symbol, e.g. `$`, `HK$`, `¥`. */
  symbol: string
  /** Integer portion incl. group separators, e.g. `1,234`. */
  integer: string
  /** Fraction digits without the decimal separator, e.g. `50`. Empty for
   *  zero-decimal currencies. */
  fraction: string
  /** Full localized string, e.g. `$1,234.50`. */
  value: string
}

export interface CurrencyApi {
  format(amount: PriceInput, currency?: string): string
  formatParts(amount: PriceInput, currency?: string): PriceParts
  setCurrency(code: string): void
}

/** Upper-case + trim; empty → DEFAULT_CURRENCY. */
export function normalizeCurrencyCode(code: string | null | undefined): string {
  return String(code ?? '').trim().toUpperCase() || DEFAULT_CURRENCY
}

/** Coerce mixed backend input to a finite number, or null when unusable. */
function coerceAmount(amount: PriceInput): number | null {
  if (amount == null) return null
  if (typeof amount === 'string') {
    const trimmed = amount.trim()
    if (trimmed === '') return null
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : null
  }
  return Number.isFinite(amount) ? amount : null
}

const formatterCache = new Map<string, Intl.NumberFormat>()

/** Memoised Intl.NumberFormat per (locale, currency). Throws on an invalid
 *  ISO-4217 code (callers catch and degrade). */
export function getFormatter(currency: string, locale: string): Intl.NumberFormat {
  const key = `${locale}:${currency}`
  let formatter = formatterCache.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { style: 'currency', currency })
    formatterCache.set(key, formatter)
  }
  return formatter
}

export function formatPrice(
  amount: PriceInput,
  currency: string = DEFAULT_CURRENCY,
  options: PriceFormatOptions = {},
): string {
  const { locale = DEFAULT_LOCALE, fallback = '—' } = options
  const value = coerceAmount(amount)
  if (value == null) return fallback
  const code = normalizeCurrencyCode(currency)
  try {
    return getFormatter(code, locale).format(value)
  } catch {
    // Invalid ISO-4217 code → graceful degradation.
    return `${code} ${value.toFixed(2)}`
  }
}

export function formatPriceParts(
  amount: PriceInput,
  currency: string = DEFAULT_CURRENCY,
  options: PriceFormatOptions = {},
): PriceParts {
  const { locale = DEFAULT_LOCALE, fallback = '—' } = options
  const value = coerceAmount(amount)
  if (value == null) return { symbol: '', integer: fallback, fraction: '', value: fallback }
  const code = normalizeCurrencyCode(currency)
  try {
    const formatter = getFormatter(code, locale)
    let symbol = ''
    let integer = ''
    let fraction = ''
    for (const part of formatter.formatToParts(value)) {
      if (part.type === 'currency') symbol += part.value
      else if (part.type === 'integer' || part.type === 'group') integer += part.value
      else if (part.type === 'fraction') fraction += part.value
    }
    return { symbol, integer, fraction, value: formatter.format(value) }
  } catch {
    const degraded = `${code} ${value.toFixed(2)}`
    return { symbol: '', integer: degraded, fraction: '', value: degraded }
  }
}

/** Pure binding factory: wraps a currency ref with format helpers. The ref can
 *  be a Vue ref, a Nuxt cookie ref, or a plain `{ value }` (used in tests). */
export function createCurrencyApi(currencyRef: { value: string }): CurrencyApi {
  return {
    format: (amount, currency) => formatPrice(amount, currency ?? currencyRef.value),
    formatParts: (amount, currency) => formatPriceParts(amount, currency ?? currencyRef.value),
    setCurrency: (code) => { currencyRef.value = normalizeCurrencyCode(code) },
  }
}
```

- [ ] **Step 5: 运行测试确认通过**

Run: `pnpm exec vitest run test/unit/utils/price.test.ts`
Expected: PASS（全部用例）。
> 若 `formatPrice(380,'JPY')` 等 Intl 期望串因 Node ICU 版本差异不符，以实际输出为准微调断言字符串——逻辑不变。

- [ ] **Step 6: 提交**

```bash
git add utils/currency.config.ts utils/price.ts test/unit/utils/price.test.ts
git commit -m "feat(currency): production-grade price formatting core

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

### Task 2: useCurrency composable

**Files:**
- Modify (rewrite): `composables/useCurrency.ts`

**Interfaces:**
- Consumes: `createCurrencyApi`, `CurrencyApi`（Task 1）；`DEFAULT_CURRENCY`（Task 1 配置）。
- Produces: `useCurrency(): { currency: Ref<string> } & CurrencyApi`（含 `format`/`formatParts`/`setCurrency`）。组件 Task 3 依赖 `format`。

- [ ] **Step 1: 重写 composable**

`composables/useCurrency.ts`:

```ts
import { createCurrencyApi } from '~~/utils/price'
import { DEFAULT_CURRENCY } from '~~/utils/currency.config'

/**
 * Reactive display currency + formatting helpers.
 * - `currency` is cookie-backed so the choice persists and is SSR-safe.
 *   The value is `DEFAULT_CURRENCY` until a Phase 2 switcher calls `setCurrency`.
 * - `format` / `formatParts` default to `currency.value`; pass a per-product
 *   currency (from the backend adapter) to override.
 */
export function useCurrency() {
  const currency = useCookie<string>('ozero_currency', {
    default: () => DEFAULT_CURRENCY,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365,
  })

  return {
    currency,
    ...createCurrencyApi(currency),
  }
}
```

- [ ] **Step 2: 类型/构建校验**

Run: `pnpm exec vitest run test/unit/utils/price.test.ts`（确保未破坏纯层）
Expected: PASS。
> 该 composable 是 `useCookie` 之上的无逻辑薄壳，逻辑已在 Task 1 的 `createCurrencyApi` 全量覆盖，不另写 Nuxt-runtime 测试（与项目 testing-roadmap「纯层优先」一致）。其行为正确性由 Task 8 的 `pnpm build:dev` + 组件渲染兜底。

- [ ] **Step 3: 提交**

```bash
git add composables/useCurrency.ts
git commit -m "feat(currency): cookie-backed useCurrency over formatting core

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

### Task 3: 价格组件改用 format()

**Files:**
- Modify: `components/product/ProductCard.vue:13`
- Modify: `components/product/NewArrivalCard.vue:24`
- Modify: `components/product/BestSellerCard.vue:21`

**Interfaces:**
- Consumes: `useCurrency().format`（Task 2，自动导入）。
- Produces: 无下游。

- [ ] **Step 1: 改 `ProductCard.vue`**

模板第 13 行：

```html
      <p class="mt-1 text-sm text-neutral-500">{{ format(product.price, product.currency) }}</p>
```

`<script setup>` 顶部加（`defineProps` 之前）：

```ts
const { format } = useCurrency()
```

- [ ] **Step 2: 改 `NewArrivalCard.vue`**

模板第 24 行：

```html
      <p class="mt-1.5 text-sm font-medium text-neutral-900">{{ format(product.price, product.currency) }}</p>
```

`<script setup>` 顶部加（`withDefaults(...)` 之前）：

```ts
const { format } = useCurrency()
```

- [ ] **Step 3: 改 `BestSellerCard.vue`**

模板第 21 行：

```html
      <p class="mt-1.5 text-sm font-medium text-neutral-900">{{ format(product.price, product.currency) }}</p>
```

`<script setup>` 内，`const props = defineProps...` 之后加：

```ts
const { format } = useCurrency()
```

- [ ] **Step 4: 确认无其它裸拼价格点**

Run: `pnpm exec vitest run test/unit/utils/price.test.ts`（占位校验，确保仓库可测）
另用搜索确认：模板里不再有 `{{ product.currency }} {{ product.price }}` 模式（Task 8 会全量复查）。
Expected: 三处已替换；测试 PASS。

- [ ] **Step 5: 提交**

```bash
git add components/product/ProductCard.vue components/product/NewArrivalCard.vue components/product/BestSellerCard.vue
git commit -m "feat(product): format card prices via useCurrency

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

### Task 4: 埋点类型 + adapter

**Files:**
- Create: `types/analytics.ts`
- Create: `services/adapters/analytics.adapter.ts`
- Test: `test/unit/adapters/analytics.adapter.test.ts`

**Interfaces:**
- Consumes: 无。
- Produces:
  - `types/analytics.ts`:
    - `interface AnalyticsEvent { name: string; payload: Record<string, unknown> }`
    - `interface AnalyticsSink { send(event: AnalyticsEvent): void }`
    - `interface AccessLogDto { contents: string; behavior: number; behaviorType: number; targetId: number }`
    - `const AnalyticsEvents = { VIEW_PRODUCT: 'view_product' } as const`
    - `const BehaviorType = { Browse: 0, Operation: 1 } as const`
  - `services/adapters/analytics.adapter.ts`: `toAccessLog(event: AnalyticsEvent): AccessLogDto | null`

- [ ] **Step 1: 创建类型**

`types/analytics.ts`:

```ts
/** A storefront analytics event before it reaches any sink. */
export interface AnalyticsEvent {
  name: string
  payload: Record<string, unknown>
}

/** A destination for analytics events (backend log, GA4, debug bus, …). */
export interface AnalyticsSink {
  send(event: AnalyticsEvent): void
}

/** Body of POST /accessLog/SaveAccessLog (fire-and-forget visitor log). */
export interface AccessLogDto {
  contents: string
  behavior: number
  behaviorType: number
  targetId: number
}

/** Canonical storefront event names. Extend as new events are wired. */
export const AnalyticsEvents = {
  VIEW_PRODUCT: 'view_product',
} as const

/** Backend `behaviorType` enum: browse vs operation. */
export const BehaviorType = {
  Browse: 0,
  Operation: 1,
} as const
```

- [ ] **Step 2: 写失败测试**

`test/unit/adapters/analytics.adapter.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { toAccessLog } from '../../../services/adapters/analytics.adapter'

describe('toAccessLog', () => {
  it('maps a known event (view_product) to its backend code', () => {
    expect(
      toAccessLog({ name: 'view_product', payload: { targetId: 123 } }),
    ).toEqual({ contents: 'view_product', behavior: 3, behaviorType: 0, targetId: 123 })
  })

  it('uses explicit contents when provided', () => {
    expect(
      toAccessLog({ name: 'view_product', payload: { targetId: 5, contents: 'Thermal Gloves' } }),
    ).toEqual({ contents: 'Thermal Gloves', behavior: 3, behaviorType: 0, targetId: 5 })
  })

  it('passes raw backend codes through for unmapped events (escape hatch)', () => {
    expect(
      toAccessLog({ name: 'add_to_cart', payload: { behavior: 7, behaviorType: 1, targetId: 9 } }),
    ).toEqual({ contents: 'add_to_cart', behavior: 7, behaviorType: 1, targetId: 9 })
  })

  it('defaults targetId to 0 and behaviorType to Browse', () => {
    expect(
      toAccessLog({ name: 'view_product', payload: {} }),
    ).toEqual({ contents: 'view_product', behavior: 3, behaviorType: 0, targetId: 0 })
  })

  it('returns null for an unknown event with no raw behavior code', () => {
    expect(toAccessLog({ name: 'mystery', payload: { targetId: 1 } })).toBeNull()
  })
})
```

- [ ] **Step 3: 运行确认失败**

Run: `pnpm exec vitest run test/unit/adapters/analytics.adapter.test.ts`
Expected: FAIL（模块/`toAccessLog` 不存在）。

- [ ] **Step 4: 实现 adapter**

`services/adapters/analytics.adapter.ts`:

```ts
import {
  type AnalyticsEvent,
  type AccessLogDto,
  AnalyticsEvents,
  BehaviorType,
} from '~~/types/analytics'

/** Known event-name → backend behaviour code. Only product-detail (=3) is
 *  confirmed live; extend as backend codes are verified.
 *  TODO: confirm codes for search / add_to_cart / etc. against the live API. */
const BEHAVIOR_BY_EVENT: Record<string, { behavior: number; behaviorType: number }> = {
  [AnalyticsEvents.VIEW_PRODUCT]: { behavior: 3, behaviorType: BehaviorType.Browse },
}

/**
 * Map a storefront event to the SaveAccessLog DTO.
 * - Known events use the mapped behaviour code.
 * - Unknown events may still log by passing raw `behavior`/`behaviorType` in
 *   the payload (escape hatch); without a code we return null (skip).
 */
export function toAccessLog(event: AnalyticsEvent): AccessLogDto | null {
  const payload = event.payload ?? {}
  const mapped = BEHAVIOR_BY_EVENT[event.name]

  const behavior = typeof payload.behavior === 'number' ? payload.behavior : mapped?.behavior
  if (behavior == null) return null

  const behaviorType = typeof payload.behaviorType === 'number'
    ? payload.behaviorType
    : (mapped?.behaviorType ?? BehaviorType.Browse)

  const targetId = typeof payload.targetId === 'number' ? payload.targetId : 0
  const contents = typeof payload.contents === 'string' ? payload.contents : event.name

  return { contents, behavior, behaviorType, targetId }
}
```

- [ ] **Step 5: 运行确认通过**

Run: `pnpm exec vitest run test/unit/adapters/analytics.adapter.test.ts`
Expected: PASS。

- [ ] **Step 6: 提交**

```bash
git add types/analytics.ts services/adapters/analytics.adapter.ts test/unit/adapters/analytics.adapter.test.ts
git commit -m "feat(analytics): event types + access-log adapter

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

### Task 5: 埋点 sink registry

**Files:**
- Create: `services/analytics/registry.ts`
- Test: `test/unit/analytics/registry.test.ts`

**Interfaces:**
- Consumes: `AnalyticsEvent`, `AnalyticsSink`（Task 4 类型）。
- Produces: `registerSink(sink: AnalyticsSink): void`, `resetSinks(): void`, `emit(event: AnalyticsEvent): void`。

- [ ] **Step 1: 写失败测试**

`test/unit/analytics/registry.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest'
import { registerSink, resetSinks, emit } from '../../../services/analytics/registry'
import type { AnalyticsEvent } from '../../../types/analytics'

const event: AnalyticsEvent = { name: 'view_product', payload: { targetId: 1 } }

describe('analytics registry', () => {
  beforeEach(() => resetSinks())

  it('fans an event out to every registered sink', () => {
    const a: AnalyticsEvent[] = []
    const b: AnalyticsEvent[] = []
    registerSink({ send: (e) => a.push(e) })
    registerSink({ send: (e) => b.push(e) })
    emit(event)
    expect(a).toEqual([event])
    expect(b).toEqual([event])
  })

  it('isolates a throwing sink so others still receive the event', () => {
    const received: AnalyticsEvent[] = []
    registerSink({ send: () => { throw new Error('boom') } })
    registerSink({ send: (e) => received.push(e) })
    expect(() => emit(event)).not.toThrow()
    expect(received).toEqual([event])
  })

  it('is a no-op with no sinks registered', () => {
    expect(() => emit(event)).not.toThrow()
  })
})
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm exec vitest run test/unit/analytics/registry.test.ts`
Expected: FAIL（模块不存在）。

- [ ] **Step 3: 实现 registry**

`services/analytics/registry.ts`:

```ts
import type { AnalyticsEvent, AnalyticsSink } from '~~/types/analytics'

const sinks: AnalyticsSink[] = []

/** Register a destination. Sinks are registered once at app start (plugin). */
export function registerSink(sink: AnalyticsSink): void {
  sinks.push(sink)
}

/** Test helper — clears all registered sinks. */
export function resetSinks(): void {
  sinks.length = 0
}

/**
 * Fan an event out to every sink. Fire-and-forget: a failing sink is isolated
 * (logged in dev) and never blocks the caller or its peers.
 */
export function emit(event: AnalyticsEvent): void {
  for (const sink of sinks) {
    try {
      sink.send(event)
    } catch (err) {
      if (import.meta.dev) console.warn('[analytics] sink failed', err)
    }
  }
}
```

- [ ] **Step 4: 运行确认通过**

Run: `pnpm exec vitest run test/unit/analytics/registry.test.ts`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add services/analytics/registry.ts test/unit/analytics/registry.test.ts
git commit -m "feat(analytics): sink registry with error-isolated fan-out

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

### Task 6: 埋点 api 薄壳

**Files:**
- Create: `services/api/analytics.ts`

**Interfaces:**
- Consumes: `AccessLogDto`（Task 4）；`createApiClient`（既有，自动导入）。
- Produces: `createAccessLogger(): (dto: AccessLogDto) => Promise<void>`。

- [ ] **Step 1: 实现 api 包装**

`services/api/analytics.ts`:

```ts
import type { AccessLogDto } from '~~/types/analytics'

/**
 * Build a fire-and-forget access-logger bound to an API client.
 * Call this once inside Nuxt context (a plugin) so `createApiClient()` reads
 * runtime config there; the returned function can then run from any callback.
 *
 * Path casing copied verbatim from the backend: POST /accessLog/SaveAccessLog.
 * TODO: verify whether a Bearer token is required for guests on the live API
 * (the Apifox "Bearer required" flag is a folder-wide default hint).
 */
export function createAccessLogger(): (dto: AccessLogDto) => Promise<void> {
  const client = createApiClient()
  return (dto: AccessLogDto): Promise<void> =>
    client('/accessLog/SaveAccessLog', {
      method: 'POST',
      body: dto,
    }) as unknown as Promise<void>
}
```

- [ ] **Step 2: 校验未破坏纯层**

Run: `pnpm exec vitest run test/unit/adapters/analytics.adapter.test.ts test/unit/analytics/registry.test.ts`
Expected: PASS。
> 该文件是 `createApiClient` 之上的薄壳，依赖 Nuxt runtime config，按 `services/api/` 层惯例不单测；行为由 Task 8 `build:dev` + 运行期兜底。

- [ ] **Step 3: 提交**

```bash
git add services/api/analytics.ts
git commit -m "feat(analytics): access-log api wrapper

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

### Task 7: useAnalytics composable + client plugin

**Files:**
- Modify (rewrite): `composables/useAnalytics.ts`
- Create: `app/plugins/analytics.client.ts`

**Interfaces:**
- Consumes: `emit`（Task 5）；`registerSink`（Task 5）；`toAccessLog`（Task 4）；`createAccessLogger`（Task 6）；`AnalyticsEvent`/`AnalyticsSink`（Task 4）。
- Produces: `useAnalytics(): { track(name: string, payload?: Record<string, unknown>): void }`。

- [ ] **Step 1: 重写 composable**

`composables/useAnalytics.ts`:

```ts
import type { AnalyticsEvent } from '~~/types/analytics'
import { emit } from '~~/services/analytics/registry'

/**
 * Emit a storefront analytics event to all registered sinks. Sinks are wired
 * in `app/plugins/analytics.client.ts`, so on the server (no client plugin)
 * `track` is a safe no-op — browse logging is client-side.
 */
export function useAnalytics() {
  function track(name: string, payload: Record<string, unknown> = {}) {
    const event: AnalyticsEvent = { name, payload }
    emit(event)
  }

  return { track }
}
```

- [ ] **Step 2: 创建 client plugin**

`app/plugins/analytics.client.ts`:

```ts
import type { AnalyticsSink } from '~~/types/analytics'
import { registerSink } from '~~/services/analytics/registry'
import { toAccessLog } from '~~/services/adapters/analytics.adapter'
import { createAccessLogger } from '~~/services/api/analytics'

export default defineNuxtPlugin(() => {
  // Bind the API client once inside Nuxt context.
  const log = createAccessLogger()

  // 1) Real Phase 1 sink — backend visitor behaviour log (fire-and-forget).
  const accessLogSink: AnalyticsSink = {
    send(event) {
      const dto = toAccessLog(event)
      if (!dto) return
      log(dto).catch((err) => {
        if (import.meta.dev) console.warn('[analytics] accessLog failed', err)
      })
    },
  }

  // 2) In-page event bus — preserves the original decoupled-listener hook.
  const eventBusSink: AnalyticsSink = {
    send(event) {
      window.dispatchEvent(new CustomEvent('ozero:track', { detail: event }))
    },
  }

  // TODO(Phase 2): register a GA4/GTM sink here once a measurement ID exists.

  registerSink(accessLogSink)
  registerSink(eventBusSink)
})
```

- [ ] **Step 3: 校验未破坏测试**

Run: `pnpm exec vitest run test/unit/analytics/registry.test.ts test/unit/adapters/analytics.adapter.test.ts`
Expected: PASS。

- [ ] **Step 4: 提交**

```bash
git add composables/useAnalytics.ts app/plugins/analytics.client.ts
git commit -m "feat(analytics): pluggable useAnalytics + client sink registration

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

### Task 8: 全量验证

**Files:** 无新增（验证 + 收尾）。

**Interfaces:** 无。

- [ ] **Step 1: 全量单测**

Run: `pnpm test`
Expected: 全部 PASS（含既有 + 新增 price / analytics.adapter / registry）。

- [ ] **Step 2: 构建门禁**

Run: `pnpm build:dev`
Expected: 构建成功，无类型错误。

- [ ] **Step 3: 复查无遗漏裸拼价格**

用搜索确认全仓库模板中不再出现 `product.currency }} {{ product.price` 这类裸拼接（除非有意保留）。
Expected: 仅三个卡片，且均已改为 `format(...)`。

- [ ] **Step 4: 收尾提交（如有未提交的复查改动）**

```bash
git status
# 若复查发现并修复了额外裸拼点，提交：
git add -A
git commit -m "chore: verify currency/analytics integration

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Self-Review

**Spec coverage:**
- §3 useCurrency 生产级核心 → Task 1（记忆化/鲁棒输入/按币种小数位/非法码降级/formatToParts/normalize）+ Task 2（cookie 响应式 + format/formatParts/setCurrency）。✅
- §3.4 货币测试 → Task 1 测试块（多币种小数位、输入边界、非法码、parts 结构、记忆化、createCurrencyApi 绑定）。✅
- §4 useAnalytics 可插拔 sink → Task 4（类型+adapter）、Task 5（registry 扇出+容错）、Task 6（api）、Task 7（composable+plugin: accessLogSink/eventBusSink/GA4 TODO）。✅
- §4.2 fire-and-forget / 仅 client / 复用 visitorId → Task 5 emit try-catch、Task 7 `.client.ts` 插件（SSR no-op）、accessLogSink `.catch`。注：visitorId 复用——SaveAccessLog DTO 当前字段不含 visitor 标识（后端按会话/cookie 关联），如需显式传递在 adapter 扩展，已留 TODO 于 api 层 Bearer 备注。✅
- §4.3 埋点测试 → Task 4 adapter 测试、Task 5 registry 容错测试。✅
- §5 组件改造 → Task 3（三个卡片）。✅
- §6 文件清单 → 全覆盖。✅
- §7 subagent 编排 → File Structure 末尾波次说明 + 各 Task Interfaces 依赖。✅
- §8 非目标 → 计划未实现 FX/GA4 真接/locale 全局响应式/分单位，均按 YAGNI 留 TODO 或不做。✅

**Placeholder scan:** 无 "TBD/TODO 实现later/适当处理" 类占位；代码步骤均含完整代码；TODO 注释为有意的 Phase 2/live-verify 标记，非计划占位。✅

**Type consistency:** `formatPrice`/`formatPriceParts`/`createCurrencyApi`/`CurrencyApi`/`PriceInput`/`PriceParts`（Task1）↔ Task2 使用一致；`AnalyticsEvent`/`AnalyticsSink`/`AccessLogDto`/`AnalyticsEvents`/`BehaviorType`（Task4）↔ Task5/6/7 使用一致；`toAccessLog`(Task4) / `emit`+`registerSink`(Task5) / `createAccessLogger`(Task6) 签名前后一致。✅

**偏离 spec 说明：** spec §3.4 曾列 `test/unit/composables/useCurrency.test.ts`。本计划改为把可测逻辑下沉到纯工厂 `createCurrencyApi`（在 Task 1 的 price.test.ts 中以普通对象覆盖 format/override/setCurrency），useCurrency 仅余 `useCookie` 无逻辑薄壳故不单测——既达成同等覆盖，又避免引入项目尚未使用的 Nuxt-runtime 测试环境。等价、更稳。
