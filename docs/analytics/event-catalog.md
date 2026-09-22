# OZERO 统计事件目录

状态：店面代码已接入，默认关闭；Google 账号、容器、正式结账样本尚待配置/验收。本文定义实现口径，不表示 Google 已收到事件。

## 责任边界

Nuxt 使用 `useAnalytics` → 应用实例 runtime → GA4 adapter → GTM dataLayer。Shopify Google & YouTube 独占托管结账阶段事件及购买；安装应用本身不会给独立 Nuxt 店面埋点。本期不接 Shopify Headless Analytics/Live View、Meta、Measurement Protocol、退款自动回传。

| GA4 名称 | 店面触发时机 | 去重或确认条件 |
|---|---|---|
| `page_view` | 当前成功导航渲染后 | hydration/重复 finish/title/hash 不增加；A→B→A、翻页各为新导航 |
| `view_item_list` | 卡片至少 50% 可见连续 250ms | 当前列表视图同商品一次；离开、隐藏标签页、撤回同意重置计时；追加分页旧卡不重复 |
| `select_item` | 点击真实商品链接 | 不包含 quick-add 和颜色预览按钮 |
| `view_item` | PDP 当前 slug 商品成功显示 | 当前导航同商品一次；购物车规格查询不触发 |
| `search` | 当前关键词首批结果成功显示，包括 0 结果 | 成功一次；失败可重试；追加页不重复；拒绝期间结果不补报 |
| `add_to_cart` | Shopify 已确认的意图商品数量增加 | 发送增加量，非整个购物车数量 |
| `remove_from_cart` | Shopify 已确认的意图商品数量减少 | 发送减少量；换规格先移除旧规格再加入新规格 |
| `view_cart` | 非空购物车稳定后 | 购物车页当前导航一次；抽屉每次打开一次，后台刷新不重复 |
| `begin_checkout` | 完成全部购物车与结账地址校验，准备打开 Shopify Hosted Checkout | 标准 GA4 电商事件；Google 失败不得阻塞结账 |
| `newsletter_popup_view` / `newsletter_popup_close` | 弹窗实际打开 / 关闭 | 保留原有时机 |
| `newsletter_popup_submit` | 邮箱格式有效，开始提交 | 不含邮箱 |
| `newsletter_popup_success` / `newsletter_popup_error` | 订阅请求成功 / 失败 | success 不是账号 `sign_up` |
| `newsletter_coupon_copy` | 剪贴板写入成功 | 失败不计 |

`add_shipping_info`、`add_payment_info`、`purchase` 在 Nuxt adapter 和 GTM sink 均禁止，由 Shopify Checkout / Google & YouTube 的官方链路负责。官方应用的事件触发/金额参数见 [Google & YouTube 事件文档](https://developers.google.com/tag-platform/gtagjs/reference/shopify-event-parameters)。是否收到每个事件以测试订单网络与 GA4 证据为准。

## 字段与金额

每条 GA4 事件显式带清理后的 `page_location`、`page_title`、`page_referrer`、`locale`、`country`。搜索页位置归一为 `/search`，标题为 `Search`；私密/未知路由不发送业务事件；referrer 仅保留 origin。query 默认仅保留合法 `page`；marketing 允许时才保留通过校验的 UTM/click 参数，不读取或复制认证/结账 URL。

电商字段：`currency`、`value`、`items[]`。item 包含 `item_id`、`item_name`、`item_brand=OZERO`、`price`、正整数 `quantity`；确知变体时包含 `item_variant`，列表增加 `item_list_id/name/index`。不传购物车 ID、visitor ID、客户 ID、原始 DTO、email、phone、token、地址。newsletter 仅接受 trigger、offerCode、offerLabel；搜索词进行长度、邮箱、URL、手机号与敏感字段过滤，无法保证识别任意自由文本中的所有个人信息，若业务需要严格零自由文本可在 GTM 不映射 `search_term`。

`value = Σ(price × quantity)`，按币种精度舍入。USD 两位、JPY 零位；购物车优先使用已确认 `lineTotal / quantity` 的折扣后单价，缺失时使用当前 `price`。不把 compare-at price 再当优惠减一次，不包含税费和运费，不用前端页面汇率换算。混币种购物车事件丢弃。

**商品 ID 契约仍待真实样本确认。** 当前测试输出使用 Shopify Product GID 的数字字符串，变体使用 ProductVariant 数字字符串，保留大整数精度。这是内部测试口径，不声称与官方应用或 Merchant Center 商品 ID 一致。正式电商需要先用官方 checkout/purchase 样本核对 `item_id` / `item_variant`；不一致时修改 `services/adapters/ga4.adapter.ts` 并增加脱敏 fixture，再开启 `ITEM_CONTRACT_VERIFIED`。若官方 ID 要求展示价对应的具体变体，必须先扩展稳定模型，不能随意选第一变体。Ads 商品 feed ID 另行核对，本期不启用自定义动态再营销商品参数。

列表 ID：`home_best_sellers`、`home_new_arrivals`、`collection:<slug>`、`search_results`、`search_discovery`、`pdp_related`、`cart_recommendations`。名称固定英文；内部导航/list 去重键不发给 Google，也不注册为自定义维度。

## 同意与失败

unknown/denied 时不记录也不排队；允许后仅在脚本等待期间缓存已脱敏事件，最多 50 条、10 秒，内存中保留原发生页上下文。撤回 analytics 清队列；撤回 marketing 清除队列中的归因参数。脚本失败后停止本次应用生命周期的发送，浏览/加购/结账继续工作。

首次同意可补当前 page/PDP/可见卡片视图，不补此前访问页、点击、加购或订阅成功。重新同意不会重复已发送的当前视图。`ozero:track` 仅发已通过相同门控与 adapter 的事件，并非独立原始日志渠道。

dataLayer 事件前缀为 `ozero_`。每条先 `{ ecommerce: null, ozero_params: null }`，再发送当前 ecommerce + ozero_params。GTM 必须采用有限映射表还原上述 GA4 名称，禁止任意 catch-all 转发。见 [GTM 配置](google-tag-manager.md)。
