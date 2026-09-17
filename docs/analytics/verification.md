# GA4 + Ads 验收记录

更新：2026-09-11。本文区分可复现的本地代码检查和仍需账号/真实域名的外部验收。不得将 dataLayer 事件存在写成“Google 收到事件”或“广告归因完成”。

| 关卡 | 当前状态 | 通过条件 |
|---|---|---|
| G0 配置/契约 | 待外部输入 | GTM/GA4/Ads 公开 ID、官方应用连接、实际 checkout item/purchase 样本、隐私配置 |
| G1 店面代码 | 本地实现与功能验证完成；整仓检查有原有例外，见实施报告 | adapter/runtime、同意、导航、曝光、确认购物车、newsletter、业务回归 |
| G2 测试 Google 接收 | 未执行 | GTM Preview + 真实 Google 网络 + GA4 DebugView 同时验证 |
| G3 正式跨域/订单 | 未执行 | 域名绑定、consent/cid/sid/source 连续、购买唯一性/金额/Ads 验证 |
| G4 发布和监控 | 未执行 | 经核验的容器和店面发布版本、负责人、7 天观察及回滚记录 |

用户已确认：Google & YouTube 已安装；已提供 `GTM-NC2VH8NF` 与 `G-91VYTDNK7B`，按测试流程配置，后台目的地和连接尚未核验；`ozero.com` 仍迁移。正式店面 canonical 固定为 `https://ozero.com`，`www.ozero.com` 仅作为重定向来源；实际 Shopify checkout hostname 尚待核验，不能写成已绑定。现有代码禁止未核对商品 ID 的正式电商上报。没有执行真实订单、Google 账号写入、容器发布、广告预算或部署。

## 本地自动化覆盖

`test/unit/analytics/`：参数脱敏、禁止事件、金额/大整数 ID、应用隔离、队列/撤回、GTM 命名空间清空、同意→目的地→业务事件顺序、有限加载、SPA 导航/复用页 hook、可见性计时、搜索成功/空结果/不补报、Shopify 隐私初始化/失败/重试/销毁。

业务回归覆盖商品卡片、搜索/列表、newsletter 和购物车。完整测试 187 个文件、1055 项通过，开发构建通过；整仓 typecheck 与 i18n 检查各有一项未修改文件中的原有问题，详见[实施报告](implementation-report.md)。测试 ID/商品均为合成 fixture；不伪造官方 purchase 样本。

[本地浏览器检查脚本](../../scripts/analytics-browser-check.py) 在稳定构建产物上完成 disabled / stub 两组检查，无页面异常。disabled 无 GTM 请求；stub 仅加载一次，验证同意更新顺序、SPA 导航、敏感页面过滤与撤回。分别使用 `python scripts/analytics-browser-check.py --base-url http://localhost:3099 --mode disabled` 和 `--mode stub`；需启动对应配置的本地构建服务器。服务器使用进程内 mock 配置，stub 场景使用合成测试 ID 与 localhost 主机白名单，未修改实际环境文件。所有外部浏览器请求均拦截，此结果不证明 Google 接收、跨域或广告归因。

## G2 浏览器矩阵（需要真实测试 ID）

| 场景 | 要检查的结果 |
|---|---|
| 初次未知、拒绝全部 | 无 GTM/Google 分析或广告请求、无事后历史队列 |
| 只允许 analytics | analytics_storage granted，其余 denied；只有允许的分析标签 |
| 只允许 marketing | analytics denied；无 GA4 业务事件，Ads 标签遵循其他 consent 状态 |
| marketing=true / saleOfData=false | ad_storage granted，ad_user_data/ad_personalization denied |
| 先拒绝浏览 A，再到 B 同意 | 只重评当前 B 的 page/PDP/可见卡片，不补历史点击/加购 |
| 同意后撤回、再同意 | 先更新 consent；队列清理；同一已记录视图不重复 |
| 首屏 / A→B→A / 后退 / ?page=2 / hash | 真实导航各一次；hash/title/hydration 不增加 |
| 手机横向卡片、50%/250ms、标签页隐藏 | 隐藏卡不计、持续可见才计、追加页旧卡不重复 |
| 搜索成功、空结果、失败重试、分页 | 一个语义搜索成功一次，无原始 keyword URL/title 泄漏 |
| 购物车重复点击、连续改量、失败、换规格、切市场 | 只发当前有效后端确认意图的差量，失败与 reconciliation 不发 |
| 抽屉反复打开、一直打开继续加购 | 每次打开一次 view_cart，一直打开刷新不重复 |
| 结账跳转 | 成功只发 checkout_redirect；Nuxt 不发 begin_checkout/purchase；Google 阻止不影响跳转 |
| /contact、/search/email、/account、/orders、/login、/payment | 标签自动事件 dl/dr/dt 与自定义参数无邮箱、token、订单/客户 ID；表单自动采集关闭 |
| GTM 被拦、超时、断网 | 无未处理错误、购物和 newsletter 仍可用 |
| en/US/USD 与 ja/JP/JPY | locale/country/currency 正确；JP 结账禁用维持原状 |

Google 网络检查要辨别 GA4 `g/collect`、Ads 目的地及 measurement ID、事件名、重复数量、value/currency；只保存脱敏的字段结论，禁止把真实客户 HAR、token、完整 checkoutUrl 或 click ID 提交仓库。GTM Preview 记录 consent/default/update、Google config、业务 tag 顺序。GA4 DebugView/Realtimes 记录已收到测试事件及日期，普通报表延迟另行等待。

## G0/G3 的订单与标识样本

使用允许的测试支付或人工批准的真实测试订单；不得为了测试自动扣款。记录以下脱敏信息：

- 同一商品/变体在 Nuxt 与官方 checkout 事件中的 ID **格式**是否相同；无需保留真实客户字段。
- USD 与 JPY precision、数量、商品折扣、订单折扣、税、运费；验证 purchase value 对应商品折扣后金额。
- 官方 transaction_id 的格式和稳定性；刷新 thank-you / 返回 order status 后相同订单是否只计一次；GTM 中无第二个 purchase。
- `_gl` 是否到达并保留、跨域前后 cid/sid 是否连续（仅记录相同/不同），session source/medium/campaign 是否保持，无 checkout self-referral。
- Ads 的一个 Primary purchase action 是否收到正确 value/currency；GA4 导入 purchase 若存在是否 Secondary；增强转化状态与 consent 是否符合实际配置。
- 页面未加载、关闭 thank-you、广告拦截等可能丢失浏览器 purchase，本期没有服务器补报，不以差异为由增加第二条 purchase 实现。

Google 官方应用和实际支付路径可能随设置改变。一个成功样本不代表所有设备、地区和 checkout 路径均通过；至少覆盖桌面/移动、允许/拒绝、普通/加速结账（如启用）。归因失败时保持 G3 未通过并先定位 linker/session，不能靠排除 referral 或抄 click ID 宣称修复。

## 发布证据模板

```text
测试时间/时区：待填
店面部署版本：待填
GTM Container ID / 已发布版本：待填
GA4 property / G ID：待填
Ads AW ID / purchase action（公开 ID）：待填
Google & YouTube 连接/事件配置：待核验
实际店面/checkout hostname 与 TLS：待核验
商品/transaction ID 契约结论：待填
G2 请求与 DebugView 结论：待填
G3 consent / cid / sid / source 结论：待填
购买金额与唯一性、Ads diagnostics：待填
负责人/回滚版本：待填
```
