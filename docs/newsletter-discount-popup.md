# Newsletter 订阅折扣弹窗 1.0

> 2026-09-27：15% 折扣码已在 Shopify 停用，弹窗已在代码中关闭、待部署生效；本页以下内容为历史设计。当前状态与恢复步骤见 [Newsletter 优惠停用](newsletter-promotion-disabled.md)。

> 2026-09-09：订阅接口已迁移到 Shopify，当前接入、服务端凭证、WELCOME15 规则及欢迎邮件配置见 [Shopify Newsletter](shopify-newsletter.md)。下文保留 Tarbo 1.0 的历史设计，旧 `/Home/Subscribe` 接口不再用于当前弹窗。

## 背景

Newsletter / 订阅折扣弹窗用于在用户首次访问或准备离站时收集邮箱，并展示订阅换折扣的固定兑换码。当前后端不是为 OZERO storefront 专门开发，优惠码能力以现有 Tarbo 后端为准。

1.0 不实现订阅后自动生成唯一优惠码。后台先创建“用途 = 订阅”的优惠券和固定兑换码，前台订阅成功后展示或兑换该固定码。

## 后端能力边界

### 可用能力

| 能力 | 接口 / 后台功能 | 用途 |
|---|---|---|
| 提交订阅 | `POST /api/Home/Subscribe?email={email}` | 保存 newsletter 订阅邮箱，返回成功提示 |
| 兑换已有营销码 | `PUT /api/coupons/exchangeCoupons?code={code}&email={email}` | 使用后台预设兑换码兑换优惠券 |
| 获取商品可用优惠券 | `POST /api/Coupons/GetProductAvailableCoupons` | 结账/商品维度查询可用优惠券 |
| 计算优惠券金额 | `POST /api/Coupons/CouponDiscountAmount` | 结账阶段计算优惠券优惠金额 |
| 获取我的优惠券 | `POST /api/Coupons/GetMyCoupons` | 登录用户查看已领取优惠券 |
| CMS 优惠券配置 | 后台优惠券新增/保存/兑换码生成 | 预先配置订阅用途优惠券和固定兑换码 |

### 不可用能力

- 订阅后自动生成唯一优惠码。
- 订阅接口返回 `couponCode` / `couponId` / `expiresAt`。
- 按邮箱查询 newsletter 是否已订阅。
- 订阅成功后自动发放一张专属优惠券。

### 不纳入 1.0

- 抽取优惠 / 抽奖优惠接口。
- 前台优惠券后台管理能力。
- 前端伪造 coupon id 或唯一兑换码。

## 1.0 功能范围

1. 展示 Newsletter 折扣弹窗，文案为 `Get 15% Off` 或同等订阅优惠表达。
2. 用户输入邮箱并提交。
3. 前端校验邮箱格式。
4. 调用 `POST /api/Home/Subscribe?email={email}`。
5. 订阅成功后展示后台预设固定兑换码，例如 `WELCOME15`。
6. 提供复制兑换码按钮。
7. 使用 localStorage / sessionStorage 控制关闭、已订阅、当前会话已展示。
8. 支持首访延迟触发和桌面端 exit-intent 触发。
9. checkout / payment 等关键转化页面不展示弹窗。
10. 记录曝光、关闭、提交、成功、失败、复制兑换码埋点。

## 实现状态

已实现 Newsletter 订阅折扣弹窗 1.0，当前固定优惠配置为 `WELCOME15` / `15% off`，`autoExchange: false`。1.0 不会自动调用优惠券兑换接口，只在订阅成功后展示后台预设固定兑换码。

已落地文件：

| 文件 | 状态 |
|---|---|
| `config/newsletter-offer.ts` | 固定优惠配置，包含 `code`、`label`、`terms`、`autoExchange: false` |
| `types/newsletter.ts` | 触发来源、优惠配置、订阅结果和埋点 payload 类型 |
| `services/api/newsletter.ts` | `POST /Home/Subscribe` API 封装，使用 query `email`，不重复拼接 `/api` |
| `composables/useNewsletterPopup.ts` | 8 秒延迟、桌面 exit-intent、manual 打开、7 天关闭冷却、订阅/会话/复制状态、checkout/payment 与全局浮层冲突屏蔽、本地埋点 |
| `components/marketing/NewsletterPopup.vue` | 邮箱校验、真实订阅提交、loading、失败态、固定码成功态、复制兑换码、提交/成功/失败/复制埋点 |
| `app/app.vue` | 在全局 `UApp` 内挂载弹窗，并把关闭、订阅、复制事件回写到本地状态 |
| `test/unit/composables/useNewsletterPopup.test.ts` | 覆盖延迟、冷却、已订阅、session、exit-intent、checkout/payment 与搜索/购物车浮层屏蔽 |
| `test/unit/api/newsletter.test.ts` | 覆盖固定优惠配置、订阅 API 路径/query、响应归一化 |
| `test/unit/components/marketing/NewsletterPopup.test.ts` | 覆盖邮箱校验、loading、成功码展示、复制、失败态和埋点 |

## 推荐前端结构

| 文件 | 职责 |
|---|---|
| `components/marketing/NewsletterPopup.vue` | 弹窗 UI、邮箱输入、提交状态、成功态、固定兑换码展示、复制按钮 |
| `composables/useNewsletterPopup.ts` | 弹窗打开/关闭、触发规则、频控、本地状态、exit-intent 监听 |
| `services/api/newsletter.ts` | 封装 `POST /api/Home/Subscribe` |
| `services/api/coupons.ts` | 可选封装 `PUT /api/coupons/exchangeCoupons` |
| `types/newsletter.ts` | 订阅触发来源、提交状态、配置类型 |
| `config/newsletter-offer.ts` | 固定优惠配置：code、label、terms、是否自动兑换 |
| `test/unit/composables/useNewsletterPopup.test.ts` | 频控、触发、状态持久化测试 |

现有项目已经有：

- `components/marketing/NewsletterPopup.vue`
- `composables/useNewsletterPopup.ts`
- `composables/useAnalytics.ts`

实现时优先扩展现有文件，不重新发明一套弹窗系统。

## 配置建议

固定订阅优惠不要散落在组件里，建议集中配置：

```ts
export const newsletterOffer = {
  code: 'WELCOME15',
  label: '15% off',
  terms: 'Valid online for 14 days. Exclusions may apply.',
  autoExchange: false
}
```

1.0 默认 `autoExchange: false`。订阅成功后只展示固定兑换码，让用户在购物车或结账页输入。只有在确认游客兑换链路稳定后，再考虑开启自动兑换。

## 用户流程

```text
用户进入站点
  -> useNewsletterPopup 判断是否可展示
  -> 延迟 8 秒或桌面 exit-intent 触发
  -> 展示 NewsletterPopup
  -> 用户提交邮箱
  -> POST /api/Home/Subscribe?email=...
  -> 成功后标记本地 subscribed
  -> 展示固定兑换码
  -> 用户复制兑换码
  -> 购物车/结账使用兑换码
```

## 弹窗显示规则

弹窗只有在全部条件满足时才可自动展示：

```text
用户未订阅
AND 当前会话未展示过
AND 当前路由不是 checkout / payment
AND 未处于关闭冷却期
AND 弹窗、搜索、购物车抽屉等全局浮层没有冲突
AND 满足 delay 或 exit-intent 触发条件
```

推荐触发条件：

- delay：页面挂载 8 秒后触发。
- exit-intent：仅桌面端，鼠标从 viewport 顶部离开时触发。
- manual：未来可用于 footer newsletter 入口或活动按钮手动打开。

## 本地状态

推荐 key：

| Key | 存储 | 含义 |
|---|---|---|
| `newsletter_popup_closed_until` | localStorage | 用户关闭后的冷却截止时间 |
| `newsletter_popup_subscribed` | localStorage | 当前浏览器已成功订阅 |
| `newsletter_popup_seen_session` | sessionStorage | 当前会话已经展示过 |
| `newsletter_coupon_copied` | localStorage | 用户曾复制固定兑换码 |

规则：

- 订阅成功后设置 `newsletter_popup_subscribed = true`，之后不再自动弹。
- 用户关闭后设置 `newsletter_popup_closed_until`，建议冷却 7 到 30 天。
- 当前会话最多自动展示一次。
- checkout / payment 页面永不自动展示。

## 接口处理

### 订阅

```text
POST /api/Home/Subscribe?email={email}
```

成功响应示例：

```json
{
  "msg": "Your email xxx@qq.com has been successfully subscribed. Thank you for your trust."
}
```

前端行为：

- 成功：展示固定兑换码，标记 subscribed，触发成功埋点。
- 失败：展示错误提示，不标记 subscribed，不展示兑换码。
- 邮箱格式错误：前端直接提示，不请求接口。

### 兑换固定码（可选）

```text
PUT /api/coupons/exchangeCoupons?code={code}&email={email}
```

1.0 默认不强制调用。原因：

- 固定码展示已满足订阅换折扣的前台体验。
- 自动兑换可能依赖登录态、邮箱绑定或后端优惠券领取规则。
- 如果兑换失败但订阅成功，用户体验和状态处理会更复杂。

如果后续开启自动兑换，必须把订阅成功和兑换成功拆成两个独立状态，不要把订阅成功误写成优惠券已领取。

## 埋点

现有事件（经统计同意门控后发送到店面 GTM）：

| 事件 | 时机 |
|---|---|
| `newsletter_popup_view` | 弹窗真正展示 |
| `newsletter_popup_close` | 用户关闭弹窗 |
| `newsletter_popup_submit` | 用户点击提交且邮箱格式有效 |
| `newsletter_popup_success` | 订阅接口成功 |
| `newsletter_popup_error` | 订阅接口失败 |
| `newsletter_coupon_copy` | 用户复制固定兑换码 |

payload 白名单：

```ts
{
  trigger: 'delay' | 'exit_intent' | 'manual',
  offerCode: 'WELCOME15',
  offerLabel: '15% off',
}
```

页面上下文由 analytics runtime 统一脱敏补充，不传原始路径、visitorId 或订阅邮箱。Tarbo `SaveAccessLog` 已移除。未同意统计时不缓存、不补报订阅行为；订阅邮件的同意与统计同意分别管理。配置默认关闭，接入和验收见[事件目录](analytics/event-catalog.md)与[GTM 配置](analytics/google-tag-manager.md)。`newsletter_popup_success` 可设为 GA4 关键事件，不作为 Ads 主要购买目标。

## UI / UX 要求

- 关闭按钮必须清晰可见。
- 不使用羞辱式拒绝文案。
- 成功态明确展示固定兑换码，不暗示“专属唯一码”。
- 文案避免承诺自动发码，例如不要写 `Your unique code is ready`。
- 推荐文案：

```text
Thanks for signing up.
Use code WELCOME15 for 15% off your first order.
```

- 条款文案需要说明有效期、适用范围和限制：

```text
Valid online for a limited time. Exclusions and minimum purchase rules may apply.
```

## 测试要求

### Composable 单元测试

覆盖：

- 未关闭、未订阅时延迟后打开。
- 已关闭且冷却未过期时不打开。
- 已订阅时不打开。
- 当前 session 已展示时不重复打开。
- exit-intent 只触发一次。
- checkout / payment 路由不触发。

### 组件测试

覆盖：

- 邮箱为空时报错。
- 邮箱格式错误时报错。
- 有效邮箱提交时进入 loading。
- 订阅成功后展示固定兑换码。
- 复制按钮调用 Clipboard API 并触发事件。
- 接口失败时展示错误，不展示兑换码。

### 验证命令

```bash
pnpm test
pnpm build:dev
```

## 验收标准

- 首访满足条件后弹窗出现。
- 用户关闭后刷新不立即再次出现。
- 已订阅用户不再自动看到弹窗。
- checkout / payment 页面不展示弹窗。
- 桌面 exit-intent 只触发一次。
- 邮箱格式错误不会请求接口。
- 订阅成功后展示固定兑换码。
- 复制兑换码可用。
- 接口失败时展示错误，不标记已订阅。
- 曝光、关闭、提交、成功、失败、复制事件可被监听。
- `pnpm test` 通过。
- `pnpm build:dev` 通过。

## 1.0 后续后端需求

自动生成唯一优惠码放到 1.0 上线后的后端改造。

建议后端能力：

- `POST /api/Home/Subscribe` 返回 `couponCode`、`couponId`、`expiresAt`。
- 同一 email 不重复生成多个首单码。
- 已领取但未过期时再次返回原有效码。
- 后台可配置优惠类型、国家、有效期、最低消费、库存、使用范围。
- 支持查询领取记录。
- 支持结账时校验并使用该 coupon。

示例响应：

```json
{
  "msg": "Subscribed successfully.",
  "couponCode": "WELCOME-AB12CD",
  "couponId": 123,
  "expiresAt": "2026-07-16T23:59:59Z"
}
```
