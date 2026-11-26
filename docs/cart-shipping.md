# 购物车运费与免邮进度

## 当前状态

- 非 mock 模式下，购物车启动及切换市场时会请求 `GET /api/shopify/shipping-policy?country=<ISO2>`，从 Shopify Admin `deliveryProfiles` 自动推导该国家的包邮（`$0`）、固定运费、满额免邮进度或降级为动态地址报价 / 结账时计算（服务端缓存 5 分钟）。详见 [Shopify 运营可控性整合说明](shopify-operational-controllability.md)。
- 环境变量中的固定模式（默认 USD 10）现作为 `read_shipping` 尚未批准或 Admin API 临时不可用时的兜底策略。
- 动态报价接口、可折叠地址表单、报价失效处理及承运商分段响应支持继续保留；Shopify Checkout 仍拥有最终真实运费与税费的唯一权威。

## 切换配置

在运行 Nuxt/Nitro 的部署环境设置，重启进程或重新部署后生效。服务器和浏览器使用同一份 Nuxt runtime config；仅修改浏览器状态不能打开服务端报价接口。

| 环境变量 | 默认值 | 含义 |
| --- | --- | --- |
| `NUXT_PUBLIC_SHIPPING_MODE` | `fixed` | `fixed` 固定估算；`dynamic` 地址报价。其他值回退至结账时计算 |
| `NUXT_PUBLIC_SHIPPING_FIXED_FEE_CENTS` | `1000` | 固定金额，整数美分。`0` 是明确免费；非法值不能被解释为免费 |
| `NUXT_PUBLIC_SHIPPING_INCLUDE_CARRIER_RATES` | `false` | 动态模式下是否请求承运商实时报价；仅 `true` 启用 |
| `NUXT_PUBLIC_SHIPPING_FREE_POLICY` | 空 | 可选免邮展示政策 JSON；空或非法配置隐藏进度 |

### 固定模式

```dotenv
NUXT_PUBLIC_SHIPPING_MODE=fixed
NUXT_PUBLIC_SHIPPING_FIXED_FEE_CENTS=1000
NUXT_PUBLIC_SHIPPING_INCLUDE_CARRIER_RATES=false
NUXT_PUBLIC_SHIPPING_FREE_POLICY=
```

隐藏地址表单且不发起报价请求。改变 Shopify 后台运费时，必须同步更新此处固定展示值。

### 动态模式

```dotenv
NUXT_PUBLIC_SHIPPING_MODE=dynamic
NUXT_PUBLIC_SHIPPING_INCLUDE_CARRIER_RATES=false
```

未提供地址显示“结账时计算”。游客可展开预估入口填写街道、城市、州／省代码及邮编，然后点击查询。目的国家跟随现有站点市场，不能通过填写不同国家绕过市场及币种校验；当前公开结账市场仍为 US，其他市场的发布控制保持原样。USD 结账不意味着所有目的国家都已经开放购物车报价。

Shopify 中按地区、重量或订单金额设置的普通费率无需开启承运商开关。若商店已配置可用的承运商实时报价，再将 `NUXT_PUBLIC_SHIPPING_INCLUDE_CARRIER_RATES` 设为 `true`。这两个开关不会替商家创建或修改 Shopify 规则。

## 金额口径

| 展示 | 计算方式 |
| --- | --- |
| 商品小计 | 现有 store 的 `subtotal`，来自 Shopify 商品行折扣前金额 |
| 商品优惠 | Shopify 实际商品优惠分摊额 `discountTotal` |
| 优惠后商品金额 | 商品小计 − 商品优惠 |
| 预计合计，不含税 | 优惠后商品金额 + 预计运费 |

新增计算使用整数美分。划线价与售价的差额不再次扣减；运费优惠不从商品金额扣减。没有运费报价时，底部显示“优惠后商品金额”，不冒充包含运费的总额。

`cartStore.total` 和 `useCart().grandTotal` 保留 Shopify 权威金额，新增 `displayTotal` 仅供页面展示。不会向 Shopify 提交本地估算作为收费依据，也不会改变结账分析事件的金额来源。

运费未知不阻止结账。商品同步错误、无有效 Shopify 总额、市场／币种异常等仍使用原有保护。地址写入可能改变购物车；若随后报价失败但能重新取得购物车，允许继续结账。若连购物车也无法重新读取，返回 409 并要求刷新，避免用旧金额继续操作。

## 动态报价调用链

`CartShippingEstimator → useCartShipping → cartStore.requestShippingEstimate → services/api/shipping → POST /api/shopify/shipping → Shopify → adapter → { cart, estimate }`

1. 前端排入现有购物车队列；结账等待已提交报价事务完成。
2. 服务端检查动态开关、完整购物车 ID、国家／语言、真实地址与 USD 数据。
3. 读取当前地址。添加或更新一次性地址，复用已有地址，明确清空被删除的第二地址行；不修改客户账户地址。
4. 查询全部配送组，完整读取分页。只接受 `SHIPPING` 配送方式，排除自提及本地配送，避免把免费自提当作免邮。每组取最低可用配送费后相加；存在多个选项时标记“起”。客户在 Checkout 最终选择配送方式。
5. 返回新购物车与报价；不把未知金额、缺失配送组或不完整响应当成零。
6. 地址、商品、优惠、市场、购物车身份、模式变更会清除旧报价；迟到响应不覆盖更新后的状态。地址和报价不保存在 localStorage。

### 失败与限制

- 无可用配送方式、网络错误、非法／非 USD 费率：不显示金额，回退到 Checkout；不使用固定 USD 10 兜底。
- 已出现运费优惠分摊，但无法确认分摊与未选择配送选项的对应关系时，不自行扣减报价，回退到 Checkout。
- 报价阶段有 30 秒事务期限；必要的购物车恢复读取最多额外 5 秒。共享锁的排队时间不包含在事务期限内。
- 承运商报价支持 Shopify `@defer` multipart 响应；响应完整后才发布报价。响应受超时和大小限制，截断／错误响应不发布部分价格。
- 复用已有进程内购物车锁。多实例部署仍存在项目原有的分布式协调限制；Shopify 后台和外部 Checkout 也不受此锁控制。报价始终属于估算。
- 当前支持完整实物购物车的普通配送报价；不新增自提、配送方式选择或多币种结账。

## 免邮进度配置

门槛必须先与 Shopify 实际规则对齐。以下 **USD 75 仅为配置示例，不是已启用政策**：

```json
{"thresholdCents":7500,"currency":"USD","countries":["US"],"basis":"after-discounts"}
```

- `basis` 支持 `before-discounts`／`after-discounts`，必须匹配商家规则。
- 仅支持配置地区内的全部商品、标准配送金额门槛。部分商品、特定州／邮编或客户资格规则不能塞进此简化配置；不支持的配置字段会使进度隐藏。
- US 市场只代表展示政策的地区上下文，不能当成已确认的收货地址。文案限定地区及标准配送，并只表示达到金额门槛。
- 进度达到 100% 不会将固定运费或 Shopify 报价自动改成零。真正免邮由 Shopify 结账规则确认。
- 无法从一次动态报价推断“还差多少钱免邮”；进度政策需要单独维护。

## 文件与验证

- `types/shipping.ts`：统一契约。
- `config/shipping-policy.ts`、`utils/shipping.ts`：配置、金额、进度。
- `composables/useCartShipping.ts`：表单与报价生命周期。
- `services/shopify/shipping.ts`、`shipping-transport.ts`：地址、报价、分页和响应解析。
- `services/adapters/shopify-shipping.adapter.ts`：Shopify 费率转换。
- `scripts/shopify-shipping-smoke.mjs --live`：创建独立游客购物车，以 Shopify 文档公开示例地址检查新增／更新报价，结束移除测试商品。不得输出购物车秘密或付款。
- `scripts/cart-shipping-browser-smoke.py --mode fixed|dynamic --base-url URL`：独立浏览器存储及拦截响应，验证桌面／移动端金额、失效和结账按钮，不操作真实购物车。

### 2026-09-15 开发店铺实测

使用独立游客购物车、一个可售商品和 Shopify 文档示例地址（131 Greene Street, New York, NY 10012, US）测试。新增地址和更新地址均返回 `ready`，1 个配送组，最低 **USD 1.49 起**；测试商品已从该购物车移除，没有付款或下单。

这是调整 Shopify 费率前的历史结果：当时国际标准配送实际保存为 CNY 9.99，转换为美元后约 USD 1.49。随后已按用户要求统一为 USD 10，见下方变更记录。

真实测试使用普通 Shopify 费率。承运商分段解析、超时、多配送组及失败恢复使用自动化契约测试覆盖，不等于商店已启用承运商服务。

### 浏览器与构建验收

- 最终 `pnpm test --maxWorkers=4`：240 个测试文件、1407 项测试全部通过。首次默认并发运行曾出现现有 restock 测试超时；该文件单独重跑通过，停止同时运行的开发服务并限制测试并发后，全量回归通过。
- `pnpm typecheck`、`pnpm build:dev`、变更文件 ESLint、`pnpm i18n:check` 均通过。
- 对构建产物分别设置 `fixed` 和 `dynamic`，在 1440px 和 390px 宽度运行浏览器验收，四组场景全部通过，无横向溢出。
- 浏览器拦截响应验证：商品 USD 60，优惠 USD 8；固定模式运费 USD 10、预计合计 USD 62；动态模式未报价 USD 52，报价 USD 12 后预计合计 USD 64；编辑地址立即清除报价；请求失败后仍可结账；默认无免邮进度。
- 浏览器自动化使用模拟 API；另以最终构建产物完成上述真实 Shopify 地址新增／更新报价，两次均为 USD 1.49 起，并清理测试商品。
- 构建存在依赖 sourcemap、较大 chunk、开发环境站点 URL 等提示，未阻止产物生成。

### 2026-09-15 Shopify 费率及公告调整

用户明确授权修改 Shopify 实际费率，并澄清仅移除免邮公告，其他公告保留。通过 Shopify Admin API 完成写入并重新读取确认；通过店铺 ID 确认连接器店铺与项目 Storefront 店铺相同。

| 配置 | 修改前 | 修改后 |
| --- | --- | --- |
| 通用方案 / Domestic（CN）标准配送 | CNY 24 | USD 10，启用，无金额／重量门槛 |
| 通用方案 / Domestic 快速配送 | CNY 72，启用 | 停用，保留原配置 |
| 通用方案 / International（28 个地区，含 US）标准配送 | CNY 9.99 | USD 10，启用，无金额／重量门槛 |
| 通用方案 / International Expedited | CNY 19.99，启用 | 停用，保留原配置 |
| `announcement_bar` 的 shipping | enabled=true | enabled=false，保留内容供以后修改 |
| `announcement_bar` 的 social / returns | enabled=true | enabled=true，已恢复启用 |
| 前端默认公告 | 免邮／社交／退货三条回退内容 | 仅删除免邮；社交／退货文案保留 |

配送国家、区域和商品归属未更改。后台目前仅有一个通用方案、一个发货位置组；不要把现有 29 个配送地区理解为已开放全球配送，前端市场发布限制仍按原配置执行。

修改后再次使用独立游客购物车和上述美国示例地址：地址新增、更新均返回 `ready`、`amountCents=1000`、1 个配送组、`isFrom=false`。已移除测试购物车商品，无下单或付款。其他地区由完整后台费率回读确认，未逐国提交地址测试。

根据用户澄清，已纠正此前暂停全部公告的操作：后台回读确认 shipping=false、social=true、returns=true，公告功能保留。修正后公告相关 3 个测试文件、10 项测试通过；空内容或请求失败时仍有退货公告，且不会回退至免邮文案。原有博客未发布过滤仍适用，链接到 `/blog` 的社交公告可能被前端隐藏，此次未改变该规则。Shopify 配置已即时生效；前端默认文案修正属于本地代码变更，需要部署新版前端后在线站点才会采用。

以后如需恢复免邮公告，在 Shopify 修改 shipping 公告内容后，将其 `enabled` 设置为 `true` 即可。运费政策仍由商家维护，固定展示值不会自动跟随后台变更。启用动态模式时设置部署变量并重启，启用承运商开关前确认商店实际支持对应服务。
