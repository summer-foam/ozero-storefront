# OZERO Shopify Headless 迁移方案

状态：实施中（目录、Cart API 与 Checkout Bridge vertical slices 已接入）

## 1. 目标

OZERO 将完全替换现有 Tarbo 后端，使用 Shopify 作为唯一 Commerce backend。Nuxt 4 继续作为 Headless storefront，Stripe 通过 Shopify Checkout 提供支付能力。

本分支的目标是：

- 保留现有 Nuxt 页面、组件、视觉系统、SSR、SEO 和静态多语言基础；
- 将商品、库存、购物车、订单、客户、物流、税费和支付迁移到 Shopify；
- 支持单店、多市场、多语言和多币种展示；
- 结账阶段统一使用 Shopify 店铺默认币种；
- Stripe 作为 Shopify 第三方支付服务商使用；
- 不保留 Tarbo runtime、Tarbo proxy、Tarbo API 兼容层或双后端开关。

## 2. 已确认决策

| 项目 | 决策 |
|---|---|
| Commerce backend | Shopify |
| Storefront | 当前 Nuxt 4 项目 |
| 部署形态 | Nuxt SSR Headless |
| 支付 | Shopify Hosted Checkout + Stripe |
| 收款主体 | 中国大陆主体 |
| Shopify Payments | 不作为前置条件 |
| 默认结算币种 | 由 Shopify 店铺配置，首选评估 USD |
| 市场 | 单店，多国家市场 |
| 语言 | 英文、日文、韩文及后续市场语言 |
| 暂不支持 | 订阅、批发、分销、复杂促销、自建支付编排 |
| Tarbo | 新分支不保留运行时接入；旧分支和 Git 历史不删除 |

中国大陆主体必须使用 Shopify 可用的第三方支付服务商。Stripe 是否可用，以该 Shopify 店铺「设置 → 付款 → 第三方提供商」中的实际列表为准。由于使用非 Shopify Payments/Adyen 支付服务商，Markets 可以用于本地化展示，但结账会转换为店铺默认币种。

## 3. 目标架构

```text
Nuxt 4 pages / components / SSR / SEO
                    ↓
             composables
                    ↓
             Commerce provider
                    ↓
              Nuxt server BFF
          ┌─────────┼─────────┐
          ↓         ↓         ↓
 Storefront API  Customer   Admin API /
                 Account API Webhooks
                    ↓
                 Shopify
                    ↓
       Shopify Hosted Checkout → Stripe
```

规则：

1. 页面和组件只依赖 `types/` 中的稳定模型。
2. Shopify GraphQL 请求只从 `services/shopify/` 或服务端 BFF 发出。
3. Storefront private token、Customer Account refresh token 和 Admin token 不得进入 `NUXT_PUBLIC_*`。
4. 最终金额、折扣、运费、税费、库存和订单状态以 Shopify 返回值为准。
5. 市场和语言分开建模：`language`、`country`、`currency`、`market` 不再共用一个 locale 字段。

### 3.1 已完成的第一条链路

`GET /api/shopify/catalog` 已建立为同源目录 BFF，当前支持：

- `operation=product&handle=<handle>`：返回稳定的 `ProductDetail`；
- `operation=products`：返回稳定的商品卡片和 Shopify cursor 分页信息；
- `operation=collection&handle=<handle>`：返回集合信息、商品卡片和分页信息；
- `operation=collections`：返回集合列表，供 Home 和 collections index 使用；
- `operation=search&query=<keyword>`：使用 Shopify product search 返回商品结果；
- `country` 与 `language`：转换为 Shopify `@inContext` 变量；
- 服务端校验 handle、分页、排序、搜索文本和地区代码；
- Shopify token 仅从 server runtime config 读取，错误响应不暴露上游 GraphQL 内容。

对应实现位于 `services/shopify/`、`services/adapters/shopify-product.adapter.ts`、`services/adapters/shopify-collection.adapter.ts`、`server/utils/shopify/catalog.ts` 和 `server/api/shopify/catalog.get.ts`。Home、PLP、PDP、Search 的非 mock 数据源已经切换到该接口；Hero、Blog 和规格 facet 暂时使用安全空态或保留现有 UI。

### 3.2 Shopify Cart API vertical slice

`POST /api/shopify/cart` 已建立同源 Cart BFF，支持：

- `get`、`create`、`add`、`update`、`remove` 和基础 `discount` mutation；
- Shopify Cart ID 和 checkout URL 的浏览器持久化；
- Cart line、Variant、商品图片、选项和 `cost` 到现有 `CartItem` 稳定模型的适配；
- PDP 加购、商品卡片 Quick Add、数量更新、删除和 Cart 恢复走 Shopify Cart API；
- Cart checkout 直接跳转 Shopify Hosted Checkout，结算币种由 Shopify 店铺配置决定。

非 mock 运行时不再调用 Tarbo cart、reconcile、shipping 或 express payment 接口。复杂促销暂未启用；Cart discount mutation 已保留给后续基础折扣码接入。

本地只需在 `.env.development` 配置 `NUXT_SHOPIFY_STORE_DOMAIN` 和 `NUXT_SHOPIFY_STOREFRONT_PRIVATE_TOKEN`；不需要把 token 发到聊天或提交到 Git。

### 3.3 Checkout Bridge vertical slice

Nuxt `/checkout` 在非 mock 模式下已切换为三步 Checkout Bridge：Contact → Shipping → Review。提交前会恢复并确认 Shopify Cart，然后通过 `cartBuyerIdentityUpdate` 写入邮箱/国家/电话，通过 `cartDeliveryAddressesAdd` 写入一次性配送地址，最后使用 Shopify 返回的 `checkoutUrl` 跳转 Hosted Checkout。Shopify 负责配送选项、税费、支付和订单创建。

实现说明和后续结账方案决策边界见 [`docs/checkout-shopify-bridge.md`](checkout-shopify-bridge.md)。当前不创建 Tarbo 订单、不创建 Nuxt PaymentIntent，也不将 Stripe/PayPal 直付按钮带入非 mock 结账页。

## 4. 功能映射

| 当前能力 | Shopify 实现 | 迁移策略 |
|---|---|---|
| Home 商品区 | Products / Collections / Metaobjects | 保留现有区块组件，替换数据 provider |
| PLP | Collections + Storefront API filters | 保留页面和筛选 UI |
| PDP | Product / Variant / Media / Metafields | 保留商品购买组件，重写 adapter |
| Search | Storefront search / predictiveSearch | 保留搜索路由和结果组件 |
| Recommended | productRecommendations | 替换推荐 API |
| Blog | Blog / Article | 复用 Blog provider 抽象 |
| FAQ / Size Guide | Page / Metaobjects | 替换静态或 mock 数据源 |
| Cart Drawer / Cart | Cart API | Pinia 只保存 cart ID 和 UI 状态 |
| Coupon | Cart discount codes | 暂只支持基础折扣码 |
| Shipping | Cart delivery groups / options | Shopify 计算物流选项 |
| Tax | Shopify Checkout | 不在 Nuxt 自行计算最终税费 |
| Payment | Shopify Hosted Checkout + Stripe | 删除 Nuxt 直接支付编排 |
| Account | Customer Account API | 重写 Tarbo JWT 认证 |
| Orders | Customer Account API | 保留订单 UI，重写读取逻辑 |
| Wishlist | App / Customer Metafields | MVP 使用明确的替代实现 |
| Reviews | Review App / 独立 provider | 不阻塞核心交易上线 |
| Newsletter | Shopify customer consent / Forms / Flow | 按可用服务选择实现 |

## 5. 关键边界

### Checkout

当前 Nuxt `/checkout` 改为 checkout bridge：负责确认购物车、买家信息和市场上下文，然后跳转 Shopify `checkoutUrl`。Shopify Checkout 负责地址、配送、税费、支付和订单创建。

不继续维护 Nuxt 内部 Stripe PaymentIntent、PayPal SDK、Tarbo 订单创建和支付状态轮询。

### 认证

使用 Customer Account API 的 OAuth 2.0 流程替换 Tarbo JWT。登录、注册、账户资料、地址和订单页面保留视觉结构，但认证状态和接口全部切换到 Shopify。

### 订单查询

登录用户使用 Customer Account API。游客订单查询优先使用 Shopify Order Status 页面；只有确认隐私权限、Admin API 和安全设计后，才实现自建游客查询接口。

### 内容

首页营销模块、FAQ、Size Guide 和品牌内容使用 Shopify Metaobjects 或 Pages。产品内容和翻译由 Shopify Admin 管理，Nuxt 只负责呈现和 SEO。

## 6. 上线门槛

必须全部满足以下条件才允许切换生产流量：

- Stripe 已在生产 Shopify 店铺启用并完成验证；
- 至少完成一笔真实金额为零或测试模式的端到端订单验证；
- 商品、Variant、图片、库存和市场价格完成核对；
- 所有目标市场已配置配送方式；
- Checkout 最终按默认币种结算；
- 支付成功、失败、取消、退款和订单邮件均已验证；
- Customer Account 登录、地址、订单读取正常；
- SEO、sitemap、canonical 和多语言 URL 通过检查；
- Webhook 具备幂等处理和失败重试记录；
- 旧分支或旧部署版本仍可作为部署级回滚点。

## 7. 回滚策略

新分支不保留 Tarbo runtime fallback。上线回滚使用部署版本或 Git commit 回滚，不使用运行时 provider 切换。旧 `main` 分支和历史提交在确认 Shopify 上线稳定前不得删除。
