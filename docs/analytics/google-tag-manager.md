# GA4、GTM 与 Google Ads 配置

2026-09-11：用户已安装 Google & YouTube，并提供 `GTM-NC2VH8NF` 与 `G-91VYTDNK7B`。按本次测试流程使用这组 ID；GTM 工作区已合并保存 18 个标签、17 个触发器、20 个自定义变量和 1 个同意模板，未发布。基础 GA4 目的地已在界面核对；Shopify 连接和真实接收尚未核验。本地 `.env.development` 已配置 test、localhost、debug=true；示例文件和 runtimeConfig 默认保持关闭。配置源文件、原工作区备份与操作结果见[容器配置交接](gtm/README.md)。

当前 ID 对应位置：`GTM-NC2VH8NF` 填入 Nuxt 的 `NUXT_PUBLIC_ANALYTICS_GTM_ID`；`G-91VYTDNK7B` 填入 GTM Google tag 的 Tag ID，并在 Shopify Google & YouTube 连接对应数据流。GA4 ID 不增加 Nuxt 环境变量。三个 Shopify 隐私配置项目前为空，权限保持 unknown，GTM 不加载。更新开发环境后需重启 `pnpm dev`。

## 1. 先建立隔离的测试配置

1. 创建 GTM Web 测试容器、GA4 测试 property/Web stream，记录公开 `GTM-…`、`G-…`，与正式配置分开。
2. 用测试店铺或受控测试窗口连接 Google & YouTube 到同一测试流。不要把本店 checkout 切换测试目的地后忘记恢复；记录原设置及恢复结果。
3. 在 Shopify Headless 中取得 **public Storefront token**，完成 [Shopify 隐私配置](google-tag-manager-consent.md)。现有服务端 private token 不能放入 public 配置。
4. 测试配置可使用以下示例；占位 GTM ID 必须换成实际测试容器。GA4 ID 在 GTM 与 Shopify 官方应用中设置，Nuxt 不额外加载 gtag.js。

```dotenv
NUXT_PUBLIC_ANALYTICS_ENABLED=true
NUXT_PUBLIC_ANALYTICS_ENVIRONMENT=test
NUXT_PUBLIC_ANALYTICS_GTM_ID=GTM-NC2VH8NF
NUXT_PUBLIC_ANALYTICS_ALLOWED_HOSTS=localhost
NUXT_PUBLIC_ANALYTICS_DEBUG=true
NUXT_PUBLIC_ANALYTICS_ITEM_CONTRACT_VERIFIED=false
```

主机白名单为逗号分隔的精确 hostname，无协议/端口/通配符。测试环境拒绝 `ozero.com`、`www.ozero.com` 和实际 Shopify checkout hostname；生产店面只接受 `ozero.com`、非 mock、debug=false，`www.ozero.com` 仅作为到 apex 的重定向来源。生产电商另需 ID 契约确认开关。主机门控不能识别容器里 G/AW ID 是否误指向正式数据，运营必须核对标签目的地。

Nuxt 4 使用 `runtimeConfig.public.analytics` 自动映射上述环境变量。SSR 部署需重启加载运行环境；静态产物需重新构建部署。不要仅修改示例文件后认为已生效。实际域名绑定与 checkout allowlist 使用原商务配置，不由本统计功能更改。

## 2. GTM 的同意顺序

容器只在配置通过且 Shopify 初始允许 analytics 或 marketing 后手动加载一次。**不得配置 All Pages Google tag。** 在 GTM 创建自己的 consent template：

- Consent Initialization – All Pages：用 `setDefaultConsentState` 将 analytics_storage、ad_storage、ad_user_data、ad_personalization 设为 denied。
- Custom Event `ozero_consent_update`：分别映射 DLV Version 2 的 `ozero_consent.analytics_storage`、`ozero_consent.ad_storage`、`ozero_consent.ad_user_data`、`ozero_consent.ad_personalization`，用 `updateConsentState` 更新；只接受 granted/denied。完整模板见[隐私配置](google-tag-manager-consent.md)。
- 模板权限仅给上述 consent types 的写入；模板执行后 `data.gtmOnSuccess()`。使用 [Google 官方 consent template APIs](https://developers.google.com/tag-platform/tag-manager/templates/consent-apis)，不以 Custom HTML 中的 gtag consent 队列命令替代。

映射：analyticsProcessingAllowed → analytics_storage；marketingAllowed → ad_storage；marketingAllowed && saleOfDataAllowed → ad_user_data/ad_personalization。unknown 全 denied。模板和 Google tag 都要通过 Tag Assistant 检查真实状态，不能仅凭 dataLayer 断定同意已应用。

加载完成后顺序：`ozero_consent_update` → 按权限各初始化一次 `ozero_analytics_ready` / `ozero_ads_ready` → 释放短队列业务事件。权限允许前不发送 ping，本期采用保守的 Basic Consent Mode 方式。已加载后撤回会发送 consent 更新，不重新加载容器。

## 3. 标签、变量与触发器

建立 DLV Version 2：`ozero_params.page_location/page_title/page_referrer/locale/country/search_term/results_count/cart_surface/trigger/offer_code/offer_label/item_list_id/item_list_name`；电商变量 `ecommerce.items/value/currency`；同意变量 `ozero_consent`。每个 Google 参数显式映射对应字段。

| 标签 | 唯一触发 | 关键设置 |
|---|---|---|
| Google tag — GA4 测试或正式 G ID | `ozero_analytics_ready` | send_page_view=false；清理后的 page fields；额外要求 analytics_storage |
| Google tag — Ads AW ID | `ozero_ads_ready` | 清理后的 page fields；额外要求 ad_storage；保留内置 consent checks |
| Conversion Linker | `ozero_ads_ready` | 要求 ad_storage；跨域按实际站点配置并验证 |
| GA4 page_view | `ozero_page_view` | 显式页面参数；要求 analytics_storage |
| GA4 ecommerce | 下方 allowlist | items/value/currency + 页面/locale/country + list/cart 字段；要求 analytics_storage |
| GA4 search | `ozero_search` | search_term/results_count + 页面字段；要求 analytics_storage |
| GA4 newsletter | 六个具体 ozero_newsletter… 名称 | trigger/offer_code/offer_label + 页面字段；要求 analytics_storage |
| Microsoft Clarity - Official | `ozero_analytics_ready` | 从 GTM 社区模板库导入并填入 Project ID `zm1lkud81z`；额外要求 analytics_storage；配置与前端私密页脱敏见 [Clarity 接入指南](microsoft-clarity.md) |
| AppLovin - Init | `ozero_ads_ready` | 自定义 HTML，Once per page；加载 `https://s.axon.ai/pixel.js`，`axon("init", { historyObserver: false })`；额外要求 ad_storage；详见 [AppLovin Pixel 接入指南](applovin-pixel.md) |
| AppLovin - page_view / ecommerce / search（7 个事件标签） | 对应 `CE - ozero_*` | 使用 `CJS - AppLovin Ecommerce Payload`（映射 `item_variant_id`）与 `CJS - AppLovin Search Payload`；不含 `purchase`（由 AppLovin Shopify App 负责）；均要求 ad_storage |

电商 allowlist：`ozero_view_item_list`、`ozero_select_item`、`ozero_view_item`、`ozero_add_to_cart`、`ozero_remove_from_cart`、`ozero_view_cart`、`ozero_begin_checkout`。使用精确匹配 Lookup Table 对应移除前缀后的七个名称。newsletter 同理参考[事件目录](event-catalog.md)，最后一个是 `ozero_newsletter_coupon_copy`。未匹配值不得触发标签。不要使用 `ozero_.*` 全转发，否则会错误发送 consent/ready 控制事件。

GA4 enhanced measurement 关闭 History page changes 的 pageview、站内搜索、表单互动；排查其他自动采集（outbound click、download、video）是否会读取私密路径，测试阶段可全部关闭。Google tag 关闭店面表单的 automatic user-provided data detection，不增加邮箱 DOM 选择器。店面不配置 Ads purchase 标签，不把 newsletter、add_to_cart 或 begin_checkout 设为主要购买转化。

标签加载后从公开页面跳入 `/account`、`/orders`、`/login`、`/payment` 等私密路由是必须验收的场景。插件在导航前设置清理后的全局 page fields，但 Google 自动事件行为取决于实际容器；须检查 Google 请求中的 dl/dr/dt 等字段及 consent，未通过前保持生产关闭。

## 4. Shopify 与 Ads

2026-09-11：用户决定稍后配置 Google Ads。本节 Ads 操作暂缓，恢复清单见 [Google Ads 配置待办](../tasks/google-ads-setup.md)；GA4 和 Shopify 隐私配置可继续推进。

在 Google & YouTube 完成 Google 账号连接、Analytics 数据流连接，以及 Ads conversion event settings。正式 Nuxt GTM 与官方应用使用同一正式 GA4 Web stream；官方应用加载结账端 Google tags。具体界面与步骤以 [Google 官方安装/配置指南](https://support.google.com/analytics/answer/16030792) 为准。

Ads 选定官方应用的一个 purchase action 为主要购买目标，确认 Count=Every、动态金额/币种、归因窗口与账户时区。检查应用建议创建的 add to cart / checkout started actions，不让它们无意成为同一广告系列的主要出价目标；如导入 GA4 purchase，用作 secondary 对照或不导入，避免两份 purchase 同时主要计数。不要假设相同 transaction_id 会跨不同 conversion actions 去重。

Google & YouTube 的 enhanced conversions 只在官方应用中按实际同意配置核验，Nuxt 不采集或哈希客户信息。Merchant Center 商品同步、网站验证/声明、落地页域名、价格库存/市场与 feed ID 另外核对；本次不创建广告或预算。

## 5. 跨域和正式启用

目标是 `ozero.com` → 实际 Shopify checkout hostname；`www.ozero.com` 仅永久重定向到 apex。GA4 的 Configure your domains 添加实际有效域名，同一 G ID 两端生效；按 [GA4 官方跨域文档](https://support.google.com/analytics/answer/10071811?hl=en) 核对 `_gl`、重定向、client/session 连续性。添加 unwanted referrals 不能修复已经断掉的 session。

现有 checkout 是异步取得 URL 后 `navigateTo(..., {external:true})`，不能假设 GTM 会像原生链接点击一样自动装饰。先采样验证；若 cid/sid/source 不连续，需要再实现 Google 支持的 linker 交接，不能拼装 `_gl`、复制 click ID 到购物车属性或改写签名 checkout URL。未解决则 G3 不通过。

按[验收记录](verification.md)完成真实样本、商品 ID 契约、隐私/网络和订单归因核对后，才填写正式容器、精确主机、environment=production，并在需要电商时设置 itemContractVerified=true。记录容器发布版本/负责人和部署版本；GTM workspace 未发布不算线上完成。
