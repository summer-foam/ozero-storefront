# Nuxt Shopify 账户中心

执行计划：[2026-09-10 完整计划](superpowers/plans/2026-09-10-shopify-account.md)。设计依据：[范围与安全边界](superpowers/specs/2026-09-10-shopify-account-design.md)。

> 域名、Customer Account callback/logout、Shopify URL 和旧站退役操作已由 [apex 域名切换运行手册](domain-cutover-runbook.md)取代。本文中带日期的 `www` 或旧域名内容保留为历史记录，不是当前操作指令；切换时必须停止旧 OAuth 发起并让精确旧 callback 原路径排空，不能重定向 callback。

## 顾客使用流程

账户入口默认进入 `/account/orders`；英文和日语均保留站内导航。资料 `/account/settings`、地址 `/account/address-book`、订单详情 `/account/orders/:encodedId`、售后 `/account/requests` 和收藏 `/account/favorites` 都在 Nuxt。Shopify 负责邮箱验证码登录及付款。忘记密码旧链接跳回登录；线上账户页面不提供密码修改。

资料支持姓名、昵称、生日、性别、营销订阅；生日可清空，性别可不填写。姓名、地址和营销偏好使用 Customer Account API，昵称/生日/性别写入应用私有 Customer metafields，未公开到 Storefront。邮箱管理打开 Shopify 原生账户 Profile，由 Shopify 完成验证与更改。商城每次读取登录会话都会核对当前客户身份和邮箱；变化后旧会话失效，需用新邮箱重新登录。新入口、Contact Resend 配置与实际发布状态见 [邮件服务收敛](email-services.md)；旧双验证码实现仅保留作历史恢复资料。

地址支持新增、编辑、删除和默认地址。修改地址簿不自动更改既有订单；订单收货地址通过订单操作单独处理。

订单支持游标分页、详情、物流、Shopify 继续付款、按现价现货重新加购、取消、订单改地址、退货、退款、换货和按包裹确认收到。确认收到只记录顾客声明；退款状态仍以 Shopify 为准。自动操作范围保守：未付款、未履约且仓库状态可确认的取消；同国家/省/邮编内、未履约且无仓库锁定的改地址。其余进入商家审核。已付款取消涉及退款，必须审核。

退换货、退款须商家审核；批准 Return 不等于退款或换货完成。退款金额由 Shopify 根据可退数量、税费和原支付交易计算。退回收货、运费退款、手续费和换货发货等复杂处理继续在原生 Shopify 订单/退货界面进行。详见 [订单自助与审核](shopify-order-self-service.md)。目前没有擅自加入 7 天取消或 30 天退货等商业规则；商家先按实际政策审核。

## 分层与接口

未登录时，`CustomerAccountPage.vue` 的登录按钮使用 `self-start`，在 `AccountLayout` 的纵向 flex 容器中左对齐，宽度随文字和内边距适配，避免默认横向拉伸占满模块。该样式用于共享此组件的订单、订单详情、资料、地址和售后页；桌面与移动端行为一致。

加载失败时的重试按钮同样使用 `self-start`，保持内容宽度和左对齐；点击仍调用 `account.load()` 重新加载当前账户页。

同一错误状态的 `UAlert` 使用 `w-fit max-w-full self-start` 覆盖组件默认的 `w-full`，使短提示按内容适配宽度并左对齐。最大宽度限制在模块内，标题使用 `break-words`，让长错误信息及连续字符在窄屏中换行。

2026-09-10 在 `/account/address-book` 验证短提示、长句和 220 个连续字符三种错误信息：2560×1271 与 390×844 两种视口共六项检查通过，短提示框约 225px，长内容不超出模块且无文字溢出。构建的前端和 SSR 编译通过，清理旧 `.output` 产物时因原生模块文件的 `EPERM unlink` 错误未能完成完整构建。

2026-09-10 使用 Playwright 拦截会话请求并返回 503，验证 `/account/address-book` 的错误状态：在 2560×1271 与 390×844 视口下，英文重试按钮宽度均约 83px，左对齐且无横向溢出；点击按钮会再次发起会话请求。

2026-09-10 使用 Playwright 验证 `/account/orders`：2560×1271 视口下，英文登录按钮从模块全宽 1430px 缩至约 214px；390×844 视口下按钮同样约 214px，模块宽 358px。两个视口均左对齐、无横向溢出，链接仍为 `/login?redirect=/account/orders`。

`app/pages → useCustomerAccountPage/useCustomerAccount → services/api/customer-account → server/api/shopify/account → services/shopify + adapters → Shopify`。

展示组件接收规范类型并发出事件，不直接请求外部接口。`types/customer-profile.ts`、`types/customer-order.ts` 是稳定模型。邮箱、订单的私密数据与令牌只在服务器处理。读取使用当前已验证的 Customer ID；写入另校验 Origin 和当前会话标识，防止另一标签页切换账户后操作错账户。页面读取不使用跨用户共享缓存；失效或切换会清空旧资料。

商家从 Shopify 后台打开嵌入式 `/shopify/account-requests`，以 App Bridge ID token 换取当前员工 online Admin token。员工权限决定可见订单和可执行动作，不接受顾客登录作为商家身份。嵌入设置细节见 [商家审核界面](shopify-merchant-requests.md)。待办详情展示请求原因、数量、地址和 Shopify 订单入口。未知结果只允许对账，不重复发送资金操作。

所有账户/API响应禁止共享缓存；账户与审核页禁止索引。嵌入页只允许配置店铺和 Shopify Admin 作为父框架。不要在代理/CDN覆盖这些响应头。

## 配置与上线步骤

1. 部署 Node 服务并配置 HTTPS `NUXT_PUBLIC_SITE_URL`、Shopify Storefront/Customer Account/Admin 凭据。Customer Account Headless 需 `customer_read_customers`、`customer_write_customers`、`customer_read_orders`（退货申请同样使用 `customer_write_customers`）；它们与 Admin app scopes 是不同配置。按 Shopify 后台可用权限重新授权。
2. 修改 `shopify/newsletter/shopify.app.toml` 的应用地址、回调地址为实际域名；此应用原本用于 Newsletter，现在共用客户字段及后台审核。配置包含 Customer 私有字段定义、订单 scopes 和 webhooks。项目正式店面 canonical 是 `https://ozero.com`，`www.ozero.com` 仅作为重定向来源；应用地址、回调和 webhook 必须直接使用 apex，不能依赖重定向。运行 `shopify app config validate --json`，然后发布并重新授权。2026-09-10 已重新登录，CLI 配置验证通过（valid: true，issues: []）；应用发布尚未执行。
3. `NUXT_PUBLIC_SHOPIFY_APP_CLIENT_ID` 与 `NUXT_SHOPIFY_ADMIN_CLIENT_ID` 必须一致；后者的 secret 留在服务端。Customer Account OAuth client ID 不是 Admin app client ID。受保护客户数据权限和超过 60 天订单的 `read_all_orders` 需单独确认。
4. 配置至少 32 字符的稳定会话密钥和持久化目录。邮件 `NUXT_ACCOUNT_EMAIL_*` 和订单 `NUXT_ACCOUNT_ORDERS_*` 已列入三个 example env。自建 Plunk 选择 `plunk` 并配置私有 API URL、`sk_*` 和已验证 From；Resend 与通用 `http` 保留兼容。SMTP 仅预留工厂接口，注册适配器后才能选择。
5. 会话、邮件事务和订单账本当前采用加密文件持久化及进程内锁，要求**单个 Node worker、持久卷**。不可直接多实例或临时文件系统部署。扩容前接入支持事务与分布式锁的共享存储；备份数据和密钥，按隐私保留策略清理。
6. `NUXT_ACCOUNT_ORDERS_MANUAL_FULFILLMENT_VERIFIED` 默认 false。确认没有不可见的外部仓库锁定后才设 true 启用符合规则的自动处理。审核本身不依赖开启此开关。
7. 在测试客户和测试订单验收：Shopify 原生 Profile 邮箱换绑与重新登录、各浏览器旧会话失效、全部资料/地址操作、未付款取消、允许的改地址、已付款取消退款、部分退货/退款、换货、分包裹收货声明、员工权限、Webhook 重复/乱序和服务重启恢复。

Shopify 标准订单通知继续由 Shopify 处理。邮箱变更验证码也由 Shopify 原生 Profile 处理；商城旧双验证码接口返回 410，不再自建发信。Shopify Messaging 用于营销邮件。自助申请的自定义通知目前通过账户状态展示，商家在嵌入待办查看；没有把所有自定义申请自动套入 Shopify 标准通知。

## 验证记录

基线为 149 个测试文件、701 项测试通过。最终 169 个测试文件、818 项测试通过；类型检查、功能范围 ESLint 和 `pnpm build:dev` 通过。i18n 检查仍报告两项账户范围外的既有问题（日语搜索插值、结算错误标题），详见执行计划。

浏览器隔离验收脚本：`python scripts/shopify-account-smoke.py --base-url http://localhost:4173`。需要启动 Nuxt 和 Python Playwright；脚本拦截全部顾客请求，不发送真实邮件、不修改 Shopify 订单。截图保存在 `.data/account-browser/`，不提交客户数据。

本轮未发布 Shopify 应用或站点，未发送真实邮件、退款或修改真实客户数据。GraphQL 静态验证、类型/构建与模拟响应测试不能替代以上实际店铺验收。


## 2026-09-10 发布准备进度

用户授权继续剩余上线步骤后，执行了 Shopify 远端版本创建。远端检查发现履约事件需要 `read_fulfillments`；已补齐并通过再次校验。创建未启用版本 `ozero-account-20260910` 成功：
https://dev.shopify.com/dashboard/233898346/apps/420942938113/versions/1122832973825

版本包含客户私有字段定义、订单权限和 Webhooks；尚未 release，现用 Newsletter 版本继续保持 active。历史记录：当时针对旧 `https://www.ozero.com/shopify/account-requests` 预定地址及 `/api/shopify/auth/session` 的可达性检查均超时，本地也没有生产部署配置。该 www 店面规划现已由 apex canonical 方案取代；当前应用地址必须按[域名切换手册](domain-cutover-runbook.md)使用 `https://ozero.com` 并重新验证。

本地 gitignored `.env.development` 已补齐随机会话密钥、持久化目录、Resend provider、订单目录、自动处理默认 false 和匹配的公开 App client ID，未覆盖已有配置，也未输出密钥。仍缺 Headless Customer Account client ID、Resend API key/From 和可访问的 HTTPS 部署地址。Chrome 后台接管分别超时/报告 `Debugger unattached`，安装权限确认与后台配置无法继续操作。

待补充实际部署域名/服务器或选择开发联调地址，恢复浏览器连接并配置缺少的凭据后，继续 release → 店铺安装权限更新 → Headless OAuth 配置 → Resend 发件验证 → 测试客户/订单验收。未触发真实邮件、订单、退款或客户变更。
