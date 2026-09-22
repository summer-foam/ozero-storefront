# 统计发布与日常维护

正式启用前先完成 [GTM 配置](google-tag-manager.md)、[隐私配置](google-tag-manager-consent.md)和 [G0–G3 验收](verification.md)。当前未发布/未联通 Google，以下报表为后台待建立清单。

## 报表口径

| 视图 | 维度与指标 | 用途 |
|---|---|---|
| 获客 | session source/medium/campaign，sessions、engaged sessions、purchase | 比较不同流量来源；不拿 event source 替代 session acquisition |
| 商店漏斗 | view_item → add_to_cart → begin_checkout → purchase | 结合 GA4 user/session 口径解释流失；purchase 以 Shopify 官方链路为唯一来源 |
| 商品 | item_id/name、items viewed/added/purchased、item revenue | 只有官方 ID 契约一致后才比较全漏斗 |
| 地区/设备 | locale、country、device category、currency | US/JP、桌面/移动差异，不混币种金额直接求和 |
| 订阅 | popup_view → submit → success，错误与复制 | success 可设 GA4 key event，不设 Ads 主要购买目标 |

GA4 自定义维度只注册 locale、country、cart_surface 等需要的低基数字段。不要注册 navigation/list view 内部序号、transaction_id、完整 URL 或自由搜索词为额外自定义维度。事件数、用户数、会话数不是同一个分母，漏斗报告明确开放/闭合与时间窗口。

财务核对以 Shopify 订单为准。GA4 purchase revenue 与相同时区、订单状态、折扣后商品收入对照；税/运费单列。退款、取消、未付款、广告阻止/拒绝同意、归因窗口和处理延迟分别解释。首期没有 refund 回传，GA4 收入不能称净收入或利润；Ads 使用自身归因窗口，也不要求三平台数字相等。

## 上线后前 7 天

每天在固定时区/时段记录：按允许同意样本的 page_view 重复、各漏斗事件异常变化、transaction_id 重复、币种/金额、self-referral、Ads diagnostics。第 1 天优先核验正式容器版本和目的地，第 2–3 天查跨域/设备差异，第 7 天汇总正常基线与已解释差异。生产不持续开启 debug_mode，不上传完整 payload 到 console 或长期日志。

代码变更涉及路由、商品价格模型、购物车队列、结账导航、Shopify pixel、GTM consent、地区设置或域名时，重新执行对应 G2/G3 场景。每次容器发布记录版本、变更说明、负责人和可恢复版本；代码与 GTM 的 event-catalog 变更一起评审。

## 回滚

1. 设置 `NUXT_PUBLIC_ANALYTICS_ENABLED=false`，按当前部署形态重启/重新部署，验证新会话不加载店面 GTM。已打开页面需刷新才能加载新配置；用户撤回同意则在当前页面立即更新同意状态。
2. 需要容器回退时恢复已记录的上一 GTM 发布版本，并复查 Preview/网络。只停止一个 GA4 event tag 不一定停止 Google tag 自动行为。
3. Shopify Google & YouTube 是独立测量来源，店面关闭不等于 checkout purchase 关闭。如需停官方测量，按授权在应用后台处理并记录。
4. 验证购物车、身份延续、checkout URL 校验、newsletter 和双语页面正常。不得恢复已移除的 Tarbo 日志、旧支付代码或第二套购买像素。

重新启用必须恢复完整门控并重复受影响验收。生产 event mismatch 时先关闭电商契约开关，定位样本/adapter，不用前端“补一条 purchase”修正报表。
