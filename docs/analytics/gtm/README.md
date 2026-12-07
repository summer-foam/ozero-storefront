# GTM 配置交接

2026-09-11，目标容器 `GTM-NC2VH8NF`、GA4 `G-91VYTDNK7B`。按本轮约定作为测试配置。

- `workspace-before.json`：通过 GTM 官方导出界面下载的原始工作区备份；9 个自定义变量、5 个内置变量，未有标签、触发器或模板。
- `ozero-test-container.json`：本次已合并导入的配置源文件，18 个标签、17 个精确匹配触发器、20 个自定义变量、1 个模板。原有 9 个变量完整保留。GTM 导入后会重新分配新增实体 ID，此文件不是保存后的官方导出。
- `ozero-consent.tpl`：自有同意模板，只写四个 consent 状态，不读取 Cookie、不发网络请求。

本地验证已检查原有变量保留、标签变量/触发器引用、禁止购买事件、分析标签的 analytics_storage 门控；模板源代码覆盖 16 种 granted/denied 组合与默认/非法值场景。此验证不替代 GTM 导入编译、模板权限校验或真实 Google 接收。

当前状态：**已发布版本 2 `2026-09-22 GA4 consent + pageview`**。发布于 2026-09-22 22:22（Asia/Shanghai），包含 18 个标签、17 个触发器和 25 个变量；版本 1 `Empty Container` 保留为回滚点。导入预览最初确认 47 个新增、0 个修改、0 个删除；保存后发布了 56 个新增项（包含原先 9 个变量）。

2026-09-22 补齐：结账自定义事件与标签已在源文件和 GTM 工作区从 `ozero_checkout_redirect` / `checkout_redirect` 改为 `ozero_begin_checkout` / `begin_checkout`。生产 release、Preview / Tag Assistant 和最终发布均已完成；该电商事件仍受店面 `itemContractVerified=false` 门禁阻止。

已在 GTM 界面核验完整 18 个标签及其触发条件、GA4 基础标签的 `G-91VYTDNK7B` / `send_page_view=false` / 清理后页面变量 / analytics_storage 额外同意要求、page_view 参数、同意更新的四个 DLV 映射和无需额外同意。模板权限显示四项 consent 均为 read=false、write=true。最终 Tag Assistant 找到 GTM 与 GA4 两个代码，Consent Default/Update 各 1 次，主页到 PDP 的 GA4 page_view 共 2 次，控制台 0 错误；GA4 Realtime 和无 Preview 的 204 collect 请求均已确认。

查看工作区：[GTM 配置](https://tagmanager.google.com/#/container/accounts/6376296809/containers/263842048/workspaces/2/tags)。不要在未完成下述联调前将工作区保存视作上线。

后续还需用真实 Shopify 商品样本解除电商门禁并完成真实订单 purchase/退款/跨域验收；Google Ads AW ID 和可用 Ads 项目仍未提供，当前未增加 Ads 标签。Nuxt 不发送 purchase，购买继续由 Shopify 官方应用负责。

行为热力图与轨迹回放通过 GTM 社区模板库的 **Microsoft Clarity - Official**（Project ID：`zm1lkud81z`）接入（复用现有 `CE - ozero_analytics_ready` 触发器与 `analytics_storage` 同意门控，不手改 `ozero-test-container.json`），详见 [Microsoft Clarity 接入指南](../microsoft-clarity.md)。

2026-12-07 补齐：**AppLovin Ads (Axon) Pixel** 已发布至容器 `GTM-NC2VH8NF` **版本 10（`Remove legacy AppLovin tags`）**（基于版本 9 `AppLovin Axon Pixel` 清理了 v5–v8 的 5 个旧版无同意门控 `AppLovin—*` 标签，版本 8 保留为回滚点）。当前线上含 27 个代码、18 个触发器（新增 `CE - ozero_ads_ready`）与 24 个自定义变量（新增 Event Key 常量与 Ecommerce / Search 两个 ES5 映射变量），全部 8 个 AppLovin 标签均绑定 `ad_storage` 同意检查且不含 `purchase`（由 AppLovin Shopify App 负责），详见 [AppLovin Pixel 接入指南](../applovin-pixel.md)。
