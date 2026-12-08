# Shopify Checkout Kit Web 业务接入

日期：2026-09-14。当前分支：默认分支 `shopify-headless`；原测试分支：`test/shopify-checkout-kit-web`。

购物车业务默认使用 Shopify 官方 Web SDK 打开新窗口结账，接收完成通知后关闭窗口并返回 Nuxt 感谢页。用户已确认成功付款、取消与拒付后重试通过，随后授权将接入带回默认分支。SDK 仍为 Alpha 版本，已知兼容性限制及各支付方式验收状态见下文；本次业务接入不代表所有浏览器与支付方式均已验收。

## 官方资料与版本

- [官方 Web 教程](https://shopify.dev/docs/storefronts/mobile/checkout-kit/web)
- [官方仓库及 Web README](https://github.com/Shopify/checkout-kit/tree/main/platforms/web)
- 依赖固定为 `@shopify/checkout-kit@4.0.1`（2026-12-08 自 `4.0.0-alpha.4` 升级至稳定版），不使用浮动版本或 unstable CDN。
- `4.0.1` 包入口 `@shopify/checkout-kit` 不再自动注册 `<shopify-checkout>`，须在客户端显式调用 `ShopifyCheckout.register()`；生命周期事件由原 alpha 的 `ec.*` 前缀改为无前缀事件：`start`、`update`、`complete`、`close`、`error`、`blocked`。

## 开启与回退

默认 `runtimeConfig.public.checkoutKitEnabled=true`，开发及生产环境示例配置均明确启用。调试事件默认隐藏：

```dotenv
NUXT_PUBLIC_CHECKOUT_KIT_ENABLED=true
NUXT_PUBLIC_CHECKOUT_KIT_DEBUG=false
```

临时环境继续使用 gitignored `.env.account-dev`，通过 `node scripts/shopify-account-dev.mjs --build` 构建独立联调版本，再按 [临时联调文档](./shopify-account-development.md) 启动。设置 `NUXT_PUBLIC_CHECKOUT_KIT_ENABLED=false` 并重新构建、重启即可恢复常规整页跳转。只有排查事件时才设置 `NUXT_PUBLIC_CHECKOUT_KIT_DEBUG=true`，使感谢页展示诊断区；购物车已移除测试面板。

## 用户流程

1. 购物车只需点击一次 **Checkout**。在这次点击内同步打开唯一命名的窗口，先显示本地化加载提示；随后复用现有购物车写入等待、市场校验、账号会话校验和服务端结账 URL 校验。
2. 校验成功后通过官方 SDK 的 `target` 命名窗口能力和 `open()` 将结账自动载入同一窗口。购物车没有“准备完成 → 再点击打开”的中间步骤。浏览器若拒绝创建窗口，自动走现有经过完整校验的当前页面结账。
3. Shopify 在新窗口完成收货、配送和付款。Nuxt 保持打开，购物车在会话期间继续锁定，防止重复结账和并发编辑。
4. 收到结构有效的 `ec.complete` 后，先标记完成再调用 `close()`，避免 SDK 同步产生的 `ec.close` 覆盖完成结果。
5. 仅对发起结账的当前购物车进行 Shopify 重新查询；只有现有购物车接口确认其不存在时才按现有逻辑清空，不把“购物车不存在”当作已付款证明。
6. Nuxt 导航到 `/checkout/complete`（日文 `/ja/checkout/complete`），显示结账完成、订单标签及订单查询入口。

**感谢页不是付款凭证。** `ec.complete` 仅作为客户端完成通知；本次接入未增加访客付款验证接口或建立购物车与付款 webhook 的服务端关联。页面明确提示付款详情以 Shopify 为准，不显示“已付款”。未来若需要显示已付款，须加入服务端订单归属和财务状态验证。

## 异常与隐私

- 手动关闭、取消、SDK 错误及超时不生成完成结果，不主动清空购物车。
- 15 秒未收到启动事件时显示未确认提示；这不能精确区分弹窗拦截、网络延迟和协议不兼容。
- 结账进行中仅在订单摘要下显示返回窗口和取消入口；未确认或错误时才显示当前页面继续结账入口，先取消 Kit 再重新准备，不复用缓存链接。若已提交付款但未收到通知，先查询订单，避免重复支付。
- 直接关闭窗口后恢复购物车和原有 Checkout 按钮，不显示取消后的测试操作面板。前端持有自己创建的窗口引用，每 500ms 检查 `closed`，补充 SDK 的父窗口 focus 检测；不读取跨域页面或 SDK 私有字段。准备期间关窗、取消或离开页面，不会在请求完成后重新打开窗口。Google Pay 问题仍待验证。
- 可恢复错误允许顾客返回 Shopify 窗口重试。
- 离开购物车页面会清理 SDK 元素、事件监听和会话；切换市场会取消当前已准备的 Kit 会话。
- SDK 只动态加载到浏览器。官方默认消息来源和窗口校验保持开启；不使用 `allowed-origins="*"`。
- 诊断区默认隐藏，显式开启 debug 时最多显示 20 条事件名称，不记录完整事件载荷、客户邮箱、地址或付款信息。
- 订单状态链接仅接受与服务端结账 URL 相同的 HTTPS origin；感谢页使用 `no-store`、`noindex` 和 `no-referrer`。
- 2026-09-20 起，最小结账回执和已验证的只读订单快照保存在当前标签页的 sessionStorage，支持刷新及返回；状态页特权链接仍不持久化。查看订单进入 OZERO 站内详情，详见 [付款后游客订单会话](./guest-order-checkout-session.md)。无有效回执时保留手动查询。

## 代码入口

- `composables/useCart.ts`：可选结账展示回调，保持服务端校验和购物车锁。
- `composables/useCheckoutKit.ts`：Nuxt 生命周期、浏览器 SDK 加载、购物车刷新和返回导航。
- `services/shopify/checkout-kit.ts`：完成/关闭/错误状态、事件清理、回执最小化及订单链接校验。
- `app/pages/cart.vue`：正常 Checkout 入口及订单摘要旁的简短异常恢复操作；原 `CheckoutKitStatus.vue` 测试面板已删除。
- `app/pages/checkout/complete.vue`：不依赖 URL 参数的结账感谢页。

## 验证与实测

自动化检查覆盖结账准备失败、购物车锁、重复点击、完成后关闭的事件顺序、取消、可恢复错误、无启动事件、非法订单链接、事件清理，以及伪造成功 URL。

浏览器实测必须记录以下结果，不能以模拟事件的单元测试代替：

- Chrome/Edge：准备 → 新窗口 → Shopify 测试付款 → `ec.complete` → 关闭窗口 → Nuxt 感谢页。
- 关闭窗口不付款；付款失败后重试；浏览器拦截弹窗；付款完成但通知缺失。
- iOS Safari 与 Android Chrome：新标签页行为、关闭与前台切换。
- 使用站外支付时，验证其返回 Shopify 后仍能发送完成事件。

现有已知问题：全项目类型检查在未修改的 `composables/useMerchantRequests.ts:28` 报泛型返回类型错误。浏览器自动化本次打开临时联调页超时，后续读取结账窗口两次返回 `Debugger unattached`；表单填写及测试付款由用户手动完成。构建和测试最终结果见本文件末尾。

## 测试分支初次验收结果（历史记录）

- 用户实测确认（2026-09-14）：可以完成测试支付，结账窗口自动关闭，成功返回 Nuxt 感谢页。这是用户报告的端到端体验结果；代理未直接读取该次订单、财务状态或事件日志。未记录浏览器版本，移动端、异常路径与站外支付兼容性仍待实测。
- 9 个测试文件、66 项测试通过，其中 Nuxt 集成测试使用真实安装的 SDK，模拟浏览器窗口和完成事件；这不等于真实 Shopify 付款通过。
- `pnpm build:dev` 与启用开关的独立联调构建均成功；修改的实现和测试文件通过 ESLint，`git diff --check` 通过。
- 最终产物：`.data/account-dev/builds/6689d3e3-4146-4d9b-886e-1e5062906391`。
- 公网 13 项 HTTP 检查通过，包括英日感谢页、匿名权限、商品、购物车和真实 Shopify 结账准备。诊断购物车已清理，未提交订单或付款。
- 公网确认 Kit 开关为 true；SDK 浏览器资源返回 200 且内容哈希与最终构建一致。
- 首次感谢页检查发现 SEO 模块覆盖 X-Robots-Tag，补充 `robots: false` 后重新构建并复测，英日页面均返回 `private, no-store`、`noindex, nofollow`、`no-referrer`。
- 类型检查仍仅报上述未修改文件的泛型错误；没有将其计为通过。
- 入口：<https://happened-erp-fleet-tune.trycloudflare.com/cart>。启动时商城 PID27044、原隧道 PID16852；再次操作前须重新核实进程身份。
- 日志位于 `.data/account-dev/`：`checkout-kit-tests.log`、`checkout-kit-typecheck.log`、`checkout-kit-build-dev.log`、`checkout-kit-build-live.log`、`checkout-kit-server.out.log` / `.err.log`、`checkout-kit-smoke.json`。可运行 `checkout-kit-headers.mjs` 复核公开开关、感谢页响应头和 SDK 资源。

## 取消与付款失败重试（2026-09-14）

按用户要求补充两项 Nuxt 集成测试，使用实际安装的 SDK：

- 将模拟窗口标记为 closed，并触发浏览器 focus，让官方 SDK 自己产生关闭事件；验证没有完成回执、仍在购物车、未触发购物车刷新，且可以开启第二个 Kit 会话。
- 在同一 SDK 元素上依次模拟可恢复错误和成功完成事件；验证错误期间窗口保留、可恢复焦点、没有感谢页或购物车刷新，成功后才关闭一次并返回感谢页。

相关 4 个测试文件、28 项测试通过，新增测试文件通过 ESLint。日志：`.data/account-dev/checkout-kit-cancel-retry-tests.log`。本次只修改测试及文档，没有修改或重新部署运行代码。

**本轮代理操作记录：**代理读到了商城首页，但点击购物车超时，恢复连接后仍返回 `Debugger unattached`，未能直接执行 Shopify 取消或拒付操作。以上模拟测试不代表 Shopify 真实拒付一定会产生 `ec.error`；它也可能只在结账表单内显示错误。用户随后按下列步骤手动验证，并明确回复“两项均通过”。

用户已验证的步骤：

1. Checkout → Open secure checkout，直接关闭 Shopify 窗口。确认 Nuxt 不进入感谢页、购物车商品保留，并能再次点击 Checkout 打开新窗口。
2. 使用 Shopify Payments 拒付测试卡 `4000 0000 0000 0002`，持卡人 `TEST BUYER`、有效期 `12/30`、安全码 `123` 提交测试付款。
3. 确认 Shopify 显示拒付提示，窗口保留，Nuxt 未进入感谢页。
4. 在同一窗口将卡号换为 `4242 4242 4242 4242`，其余测试资料不变，重新提交。确认成功后窗口自动关闭并返回 Nuxt 感谢页。

卡号来源：[Shopify 官方支付测试文档](https://help.shopify.com/en/manual/checkout-settings/test-orders/payments-test-mode)。

用户确认结果（2026-09-14）：取消后购物车保留、可再次结账；拒付后结账窗口保留且未进入感谢页，同窗口换成功卡重试后自动关闭并返回感谢页。该结果来自用户当前浏览器的实测反馈，未记录浏览器版本或独立核对该次订单。后续 CLI 报告中的无头环境直接关窗状态恢复问题仍作为独立环境差异保留，不以用户本次通过结果视为该问题已修复。

## Playwright CLI 实测（2026-09-14）

本节为后续真实浏览器验收，更新上文“真实取消和拒付未完成”的历史状态。测试对象为 Checkout Kit Web 功能；用户明确不要求 WebKit 内核。用户授权测试所有可用支付方式、确认 Shopify 支付测试模式开启，并提供了店铺前台访问密码。没有修改应用运行代码或远端支付配置。

### 环境与范围

- 联调入口：`https://happened-erp-fleet-tune.trycloudflare.com/`。
- Playwright CLI `0.1.19`，其 Playwright 依赖为 `1.63.0-alpha-2026-08-31`；Chrome `153.0.8010.37`，无头运行。
- 桌面：商城视口 `1440 × 1000`，Kit 自行打开的结账窗口为 `600 × 600`。
- 移动：独立 Pixel 7 设备模拟会话，商城视口 `412 × 839`，启用触摸及移动 UA；不是 Android 或 iOS 真机验收。
- 市场：美国 / USD；商城英文，实际 Shopify 结账页为简体中文。
- 商品：Training Grip Glove，Black / M，每个购物车 1 件，商品金额 `$34.00`；信用卡测试使用 Standard 配送 `$1.49`。
- 全新浏览器最初收到 `storefront_password_required`，SDK 随后关闭窗口。通过 Shopify 前台密码页验证后恢复。密码、Cookie 和含凭证的结账 URL 不写入本文。
- 当前结账实际显示信用卡、Shop Pay、Google Pay。未显示 PayPal；未将未显示的方法算作已测试通过。信用卡测试使用 Visa 测试卡，没有逐一验收 Mastercard / UnionPay 卡组织。

### 结果矩阵

| 支付方式 / 操作 | 桌面 | 移动模拟 | 实际证据 |
| --- | --- | --- | --- |
| 信用卡拒付 | 通过 | 通过 | 提交官方拒付卡后显示“您的卡交易失败。请重试或使用其他付款方式。”；子窗口保留，商城仍在 `/cart`，商品未清空 |
| 拒付后同窗口改卡成功 | 通过 | 通过 | 换成功测试卡后收到真实 `ec.complete`，`checkout.status=completed`；子窗口关闭，商城返回 `/checkout/complete` |
| 完成后购物车刷新 | 通过 | 通过 | 再次进入 `/cart`，均为 `My Bag (0 Items)` / `Your cart is empty` |
| 商城 `Close checkout` 取消正在进行的结账 | 通过 | 通过 | 实际子窗口关闭，仅剩商城页；保留 1 件商品，Checkout 恢复可用 |
| 准备完成但尚未打开窗口时取消，再次准备 | 通过 | 未单独执行 | 桌面商品保留，能再次出现 `Open secure checkout` |
| 直接关闭结账子窗口 | 观察到异常，需有头复核 | 观察到异常，需真机复核 | 无头浏览器中 `page.close()` 后商城仍显示进行中，Checkout 保持禁用；显式 `Close checkout` 可恢复 |
| Shop Pay 登录页返回 | 通过 | 通过 | 进入 `shop.app` / `pay.shopify.com` 登录表单，点击“返回”恢复原结账页；Kit 参数保留，商品保留，无感谢页 |
| Shop Pay 成功 / 拒付 | 用户后续自测 | 用户后续自测 | 用户确认没有测试账户，将自行测试；本轮未提交账户创建、验证码或付款 |
| Google Pay 成功 / 拒付 | 阻塞 | 阻塞 | 点击入口后没有出现 Playwright 可操作的钱包窗口，Google Pay 按钮禁用，停在“在 Google Pay 窗口中继续购买” |
| Google Pay 遮罩上的“取消” | 未通过 | 未通过 | 点击后等待 8 秒，取消提示仍可见、钱包按钮仍禁用；刷新结账或商城 `Close checkout` 可恢复 |

共完成两笔信用卡成功测试结账，均先经历真实拒付再在同窗口重试。没有将 SDK 模拟事件或直接访问感谢页算作付款成功。浏览器完成事件及购物车刷新已验证；本轮没有读取 Shopify Admin 的财务状态或核验付款 webhook，因此不把感谢页当作服务端“已付款”凭证。

### 问题与限制

1. **Google Pay 流程停滞，取消不退出。** 两个隔离会话均复现；将结账页设为活动标签后再次验证，10 秒内仍未出现新的钱包页面。根因尚未确定，不能据此断言真实设备也无法支付。应在可用 Google Pay 钱包及有头浏览器/真机条件下复核。
2. **直接关窗后商城状态未恢复。** 安装的 SDK `dist/index.js:1017` 仅在父窗口 `focus` 事件后检查子窗口 `closed`。本轮无头环境中关闭子页面、`bringToFront()` 后，父页已报告 `document.hasFocus()=true`，但未观察到自动关闭状态更新；点击“Return to checkout window”也未恢复。未人工注入 `focus` 或 `ec.close` 来制造通过结果。商城显式取消按钮可可靠关闭和解锁。
3. **移动商品页横向溢出。** Pixel 7 视口宽 412，文档 `scrollWidth=675`。评价错误区域的段落右边界达到约 675；实际出现评价 API 502 错误及长请求地址。溢出影响订阅弹窗关闭及加购的指针点击，本轮用 Escape 关闭弹窗、键盘激活加购进入购物车，并如实记录此绕行。独立新页面复核仍可复现；购物车和感谢页宽度均为 412，无该溢出。
4. **测试环境访问差异。** `checkout.ozero.com` 在本机浏览器返回 `ERR_CONNECTION_CLOSED`；本轮 Kit 实际使用 `ozero-store.myshopify.com`，经前台密码验证后可完成信用卡测试。该错误没有被归因为信用卡付款失败。

### 重现与证据

本轮使用 CLI 持久会话及 `run-code` 执行真实页面操作，未拦截或伪造支付响应。CLI 安装在 gitignored `.data/playwright-npm-cache/`，没有增加项目依赖。

```powershell
npm --cache .data/playwright-npm-cache exec --yes --package=@playwright/cli@0.1.19 -- playwright-cli --help
$pwCli = rg --files --hidden --no-ignore .data/playwright-npm-cache/_npx -g playwright-cli.js | Select-Object -First 1
node $pwCli -s=checkout-desktop open https://happened-erp-fleet-tune.trycloudflare.com/ --browser=chrome
node $pwCli -s=checkout-desktop resize 1440 1000
node $pwCli -s=checkout-mobile open https://happened-erp-fleet-tune.trycloudflare.com/ --browser=chrome --device="Pixel 7"
```

操作顺序：通过 Shopify 前台访问密码 → 商品选择 M → Add to Bag → View bag → Checkout → Open secure checkout → 填写合成买家/美国地址 → 信用卡拒付 → 同窗口换卡成功 → 检查感谢页和购物车。随后创建新的独立购物车检查 Shop Pay、Google Pay 和取消操作。

- 拒付卡：`4000 0000 0000 0002`；成功卡：`4242 4242 4242 4242`；姓名 `TEST BUYER`；有效期 `12/30`；安全码 `123`。
- 测试邮件使用 `example.com`，不使用真实客户资料。
- 测试卡及 Shop Pay 测试账户要求参见 [Shopify 官方说明](https://help.shopify.com/en/manual/payments/shopify-payments/testing-shopify-payments)。
- 本地证据目录：`.data/checkout-kit-cli-2026-09-14/`，不提交浏览器原始会话数据。
- 主要截图：`desktop-card-declined.png` / `mobile-card-declined.png`、`desktop-card-success.png` / `mobile-card-success.png`、`*-cart-after-success.png`、`*-close-active-checkout.png`、`*-manual-close-stale.png`、`*-shop-pay.png`、`*-shop-pay-returned.png`、`*-google-pay-blocked.png`、`mobile-product-overflow.png`。
- 汇总记录：同目录 `results.json`。浏览器原始输出在 `.playwright-cli/` 及同目录的 `mobile-raw/`；可能包含临时结账凭证，不应直接分享或提交。

用户明确将自行完成 Shop Pay 成功和拒付测试。其余后续验收条件为有头浏览器/真机 Google Pay 条件，以及直接关闭子窗口后的真实焦点切换验证。当前不能宣布所有支付方式全部通过。

收尾时已通过页面移除两端为快捷支付建立的未付款临时购物车商品，均确认恢复空购物车。两笔成功测试结账记录保留，未执行订单取消或退款。

## 默认分支业务接入（2026-09-14）

按用户要求向远端核实默认分支为 `shopify-headless`。切换时默认分支与测试分支均指向 `bb4b6ee`，已将工作区 Kit 实现、测试和文档完整带回默认分支，没有覆盖已有改动。尚未提交或推送。

- 购物车默认调用 Kit；关闭功能开关时继续使用现有标准 Shopify 结账。结账准备、会话与市场校验、服务端 URL 校验和购物车锁继续复用业务链路。
- 面向顾客隐藏事件诊断；购物车与感谢页均只在显式开启 debug 时显示。英日文提示去掉 SDK 事件术语。
- 取消状态增加重试入口，窗口打开中及结账中也可切换到当前页面继续结账；该入口先取消 Kit，再重新获取结账地址。
- 新增组件及感谢页行为测试先验证失败，再完成实现。最终 10 个文件、74 项结账相关测试通过，日志：`.data/account-dev/checkout-kit-business-tests.log`；修改的实现与测试文件通过 ESLint。
- 保留以上真实支付验收记录和限制。本轮业务接入未重新提交测试付款，也未将客户端完成页升级为服务端已付款证明。
- `pnpm build:dev` 与独立联调构建均成功，产物为 `.data/account-dev/builds/7587bdc5-afcb-4d34-b994-f4d23c314885`。保持原隧道，核实身份后用新商城 PID46816 替换 PID27044；隧道仍为 PID16852。
- 公网 13 项 HTTP 检查通过，覆盖页面、匿名权限、商品、购物车和真实 Shopify 结账准备；诊断购物车已清理。公开配置确认为 `checkoutKitEnabled:true`、`checkoutKitDebug:false`，英日感谢页隐私响应头及 SDK 资源哈希与新构建一致。
- 类型检查仍仅报告未修改的 `composables/useMerchantRequests.ts:28` 泛型错误（TS2322），未计为通过。`git diff --check` 通过。
- 本轮日志在 `.data/account-dev/`：`checkout-kit-business-build-dev.log`、`checkout-kit-business-build-live.log`、`checkout-kit-business-typecheck.log`、`checkout-kit-business-smoke.log`、`checkout-kit-business-headers.log`、`checkout-kit-business-server.out.log` / `.err.log`。联调仍为临时环境，未部署正式站点或更改远端支付设置。

## 单击结账流程修正（2026-09-14）

用户指出第一版业务接入仍保留测试面板和第二次点击，未满足正常结账体验。已删除 `CheckoutKitStatus.vue` 及其面板测试，改为原 Checkout 按钮直接创建唯一命名的加载窗口，异步校验完成后由官方 SDK 自动在同一窗口呈现结账。没有预取或持久化结账 URL，也没有替换 `window.open`、访问 SDK 私有字段或放宽来源校验。

窗口在用户点击内创建，规避异步请求后新开弹窗失去用户激活的问题；窗口引用为 null 时自动执行现有标准结账。依据：已安装 SDK `target: CheckoutTarget | string` 的公开类型和命名窗口实现，以及 [MDN Window.open](https://developer.mozilla.org/en-US/docs/Web/API/Window/open) 的窗口复用规则。

取消后恢复原 Checkout 按钮。前端检测自己持有窗口的 `closed` 状态，准备期间关闭也不会等接口返回后再打开；所有退出路径清理窗口与监听。付款失败仍留在原 Shopify 窗口重试，有效完成通知才关闭并返回感谢页。原有购物车锁、账号、市场、服务端域名校验继续生效。

- 新增7项直接结账测试先失败，修正后通过。包括同步开窗与同窗口自动呈现、被拦截后的当前页面回退、准备期关窗、准备失败、无 focus 事件时直接关窗、重复点击与卸载、购物车操作中禁止启动。
- 最终11个文件84项回归通过，包含原有成功返回和失败重试；修改文件 ESLint 和 `git diff --check` 通过。
- 标准及独立联调构建均通过；当前产物 `.data/account-dev/builds/4ef93476-6fb3-4365-837c-1c6150bc9c01`，商城 PID1952 替换 PID46816，隧道仍为 PID16852，操作前须重新核实身份。
- 公网13项 HTTP 检查、Kit 配置、SDK 资源哈希与感谢页隐私响应头通过。类型检查仍仅有 `useMerchantRequests.ts:28` 的既有 TS2322。
- 本轮日志：`.data/account-dev/checkout-kit-direct-*.log`。浏览器验证证据：`.data/checkout-kit-direct-cli/`。

### Playwright CLI 页面验证

按用户要求使用已安装的 Playwright CLI `0.1.19`，独立 Chrome 无头浏览器；本轮没有模拟支付响应或完成事件。

- 从真实商品页选择 Training Grip Glove / Black / M，点击 Add to Bag，然后进入购物车，确认1件商品。
- 桌面1440×1000截图确认中间测试面板和 Open secure checkout 按钮已移除，保留订单摘要中的正常 CHECKOUT 按钮。
- 初次点击已创建窗口并导航到 Shopify，但新浏览器被店铺前台密码保护拦截，窗口随后关闭；另外打开店铺首页确认进入 `/password`。用户随后提供访问密码，已解锁并完成下述 Kit 全流程验证；密码不写入文档。
- 延迟真实 `/api/shopify/checkout` 请求（只延迟，继续转发原请求，不伪造结果），在加载阶段直接关闭窗口；请求结束后没有重新打开，购物车保留1件、Checkout 恢复可用。
- 将同一浏览器视口设为412×839，购物车 `scrollWidth=412`，无横向溢出；这是移动宽度布局检查，不是真机或完整移动设备验收。
- 截图：`cart-desktop.png`、`cart-mobile-width.png`。商品页既有 Judge.me 502 和 `checkout.ozero.com` 连接失败仍可见，本轮未修改相关模块。

### 解锁店铺后的 Kit 实测结果

2026-09-14 用户提供店铺访问密码后，继续使用同一 Playwright CLI Chrome 会话，从 Nuxt 购物车点击一次 CHECKOUT。不是直接打开托管结账链接：

- 商城实际存在 `SHOPIFY-CHECKOUT` 元素，`target` 为本次唯一的 `ozero-checkout-…` 命名窗口，`src` 主机为 `ozero-store.myshopify.com`。
- 真实结账 URL 带 `ck_version=4.0.0-alpha.4`，商城收到真实 `ec.start` / `incomplete`。页面显示收货、配送、信用卡表单；保留的店铺密码验证标签不参与结账。再次开启前有2个页面，开启后3个，恰好增加一个窗口。
- 直接 `page.close()` 关闭真实 Kit 窗口，没有注入 focus 或关闭事件；商城自动恢复 Checkout，保留1件商品，并收到 `ec.close`。再次点击正常开启新的单个 Kit 窗口。
- 提交官方拒付测试卡后 Shopify 显示拒付提示，原窗口保留，商城仍在 `/cart`，Checkout 保持锁定，没有感谢页。
- 同一窗口换成功测试卡后完成一笔测试结账，金额 USD35.49（商品34.00、Standard配送1.49）；真实 `ec.complete` / `completed` 断言通过，窗口自动关闭，Nuxt 返回 `/checkout/complete`。感谢页显示订单标签 `7YDRWVCQF`。
- 重新进入购物车，实际页面为 `My Bag (0 Items)` 和 `Your cart is empty`，已保存截图。桌面感谢页和412px宽感谢页均已截图检查；本轮不是移动真机支付测试。

脚本适配记录：拒付后 Shopify 清空了其他安全卡字段，仅替换卡号的首次重试被表单校验挡住；补齐有效期、安全码及姓名后成功。成功脚本最后误用 heading 定位空购物车文案而超时，之前的完成事件、窗口关闭与感谢页检查已通过；改为真实文本定位器后只读复查空购物车通过，没有再次付款。

没有模拟支付响应、创建假的完成事件或通过 URL 参数制造成功页。此轮确认客户端真实测试结账、完成回调和返回体验；未读取 Shopify Admin 财务状态，不将感谢页视为服务端收款证明。测试订单保留，没有取消或退款。未重新验收 Shop Pay / Google Pay。

证据均在 `.data/checkout-kit-direct-cli/`：`retry-open-result.log`、`close-active-result.log`、`decline-result.log`、`final-cart-result.log`；截图 `verified-kit-checkout.png`、`cart-checkout-active.png`、`card-declined.png`、`thank-you-desktop.png`、`thank-you-mobile-width.png`、`cart-after-close.png`、`cart-after-payment.png`。原始 CLI 输出可能含临时结账凭证，不直接分享或提交。

## ozero.cc 结账窗口自动关闭排查（2026-09-15）

用户报告新部署站点“弹出结账窗口之后然后回调失败”。使用 Playwright CLI 0.1.19 / Chrome 153.0.8010.37 的独立无头浏览器复现；部署为 `8af9fd2` 的 CI attempt 6。本次只检查，不修改应用代码、Shopify 设置或提交付款。

### 复现与根因

从 `/product/aerofit-lightweight-running-gloves` 选择 Black / One Size，加入 1 件 USD29.00 商品，点击 View bag，再点击一次 CHECKOUT。实际事件顺序：

| 环节 | 实际结果 |
|---|---|
| 购物车校验与匿名会话接口 | HTTP 200 |
| `POST /api/shopify/checkout` | HTTP 200 |
| Kit 窗口 | 成功创建，导航到 `ozero-store.myshopify.com` |
| `ec.error` | `code: storefront_password_required`，`content: This shop is password protected`，`severity: unrecoverable` |
| 后续事件 | `ec.close`，窗口自动关闭 |
| 商城状态 | 保留 1 件商品，CHECKOUT 恢复可点击，未进入感谢页 |

独立打开 `https://ozero-store.myshopify.com`，实际进入 `/password`，页面显示 **Opening soon** 和 **Enter using password**，与 SDK 报错一致。失败发生在加载 Shopify 结账阶段，尚未发生付款完成事件；本次证据不能说明付款成功后的回调存在问题。

### 处理方式

- 保留测试期密码保护时，测试者应先在同一浏览器访问 Shopify 原始店铺，输入店铺访问密码，再回到 `ozero.cc/cart` 重试。不是 Shopify 管理员登录密码。本轮未获取或填写访问密码，因此未执行解锁后的对照测试。
- 准备开放店铺时，在 Shopify **Online Store** 将访问模式从 **Private** 改为 **Public**；密码设置位于 **Online Store → Preferences → Store access**，旧版界面可能显示 Password protection。此操作会开放 Shopify 店铺，需由店主决定。[Shopify 官方说明](https://help.shopify.com/en/manual/online-store/themes/password-page)
- 当前商城未向顾客展示具体密码保护原因，窗口关闭后恢复普通 CHECKOUT 按钮。可另行改进不可恢复 SDK 错误的提示；本轮没有修改该行为。

### 证据与范围

- 截图：`.data/checkout-ozero-20260915/shopify-password.png`、`cart-after-checkout.png`、`cart-cleaned.png`。
- 浏览器还记录到 `https://checkout.ozero-store.myshopify.com/api/unstable/graphql.json` 的 `ERR_SSL_VERSION_OR_CIPHER_MISMATCH`。这是单独的域名/TLS 异常；此次结账终止有明确的密码保护错误码，不将该网络错误认定为根因。
- 初次诊断的 CLI 观察器使用了其执行沙箱不提供的 `URL` 全局对象，导致 CLI 守护进程断开；修正观察器后完成上述复现。这是诊断工具错误，不是商城运行错误。断开前的匿名测试购物车未保留凭据，无法核验清理；后续完成复现的测试购物车通过页面清空。
- 没有修改、伪造或拦截 Shopify 支付响应，没有注入完成/关闭事件，没有输入信用卡、创建订单或发送邮件。本次不是移动真机或付款完成后的返回流程验收。

## ozero.cc 测试付款复测（2026-09-15）

用户关闭店铺密码保护后，明确确认 Shopify Payments 测试模式已开启，并授权提交一笔测试订单、检查付款后的返回流程。使用 Playwright CLI 0.1.19 / Chrome 153.0.8010.37 的独立桌面无头会话，从真实商品页加购并经商城 CHECKOUT 按钮进入结账；本轮未修改应用代码、服务器或 Shopify 设置。

| 检查 | 实际结果 |
|---|---|
| 商品与金额 | AeroFit Lightweight Running Gloves，Black / One Size，1 件；商品 USD29.00，Standard shipping USD10.00，税 0，总额 USD39.00 |
| 结账准备 | 购物车、匿名会话和结账接口 HTTP 200 |
| 打开窗口 | 收到真实 `ec.start / incomplete`，显示收货与信用卡表单，未再出现 `storefront_password_required` |
| 直接关闭后重试 | 关闭真实窗口后收到 `ec.close`；CHECKOUT 恢复可用，购物车保留 1 件；再次点击收到第二次 `ec.start` |
| 测试付款 | 使用 Shopify 官方成功测试卡及明确标识的虚构测试资料，提交 1 次；收到真实 `ec.complete / completed` |
| 订单标识 | `LZJIF8JYV`；Shopify order ID `6375027310727` |
| 自动返回 | 窗口自行关闭，随后收到 `ec.close`；商城自动进入 `https://ozero.cc/checkout/complete`，感谢页显示对应订单标识 |
| 购物车 | 重新进入 `/cart`，等待 Nuxt hydration 完成后显示 `My Bag (0 Items)` 与 `Your cart is empty` |

结账页面未显示测试模式横幅；测试模式依据用户明确确认，付款使用官方测试卡，实际完成事件与页面状态均通过。未读取 Shopify Admin 的 test 标记或财务状态，不将客户端感谢页视为真实收款证明。本次没有模拟支付响应、注入完成事件或手动跳转感谢页；测试订单保留，未取消或退款。未覆盖本次拒付重试、移动真机、Shop Pay、Google Pay 或收据邮件投递。

诊断脚本适配：地址输入实际为 `combobox`，首次 `textbox` 定位超时，修正后继续同一结账；支付提交后读取弹窗正文时窗口恰好自动关闭，导致取证命令报错。随后只读检查确认真实完成事件、感谢页及购物车清空，没有再次提交付款。这两次为自动化脚本问题，不是本轮商城结账失败。

证据目录：`.data/checkout-ozero-retest-20260915/`。脱敏断言日志 `result-redacted.log`；截图 `checkout-open.png`、`before-test-payment.png`、`thank-you.png`、`cart-after-payment.png`。临时浏览器状态文件测试结束后删除，原始 CLI 输出可能包含临时结账 URL，不分享或提交。

## 2026-12-08 升级至 `@shopify/checkout-kit@4.0.1` 与 CSP `frame-src` 补齐

- **SDK 升级与适配**：将 `package.json` 中的 `@shopify/checkout-kit` 从 `4.0.0-alpha.4` 固定升级至稳定版 `4.0.1`：
  - `composables/useCheckoutKit.ts` 在动态导入后显式调用 `ShopifyCheckout.register()` 注册 `<shopify-checkout>`；
  - `services/shopify/checkout-kit.ts` 将生命周期事件监听切换为稳定版无前缀事件 `start`、`complete`、`close`、`error`，并新增 `blocked` 事件监听（弹窗被拦截时立即切为 `unconfirmed` 以便回退标准结账）。
- **CSP `frame-src` 结账源补齐**：`server/utils/security/headers.ts` 将严格校验后的 `shopifyStoreDomain`、`checkoutAllowedHosts` 与 `shopifyPrivacyCheckoutRootDomain` 同步纳入 `frame-src`，保持无通配符、非法主机名自动拒绝，与后端 `trustedShopifyUrl` 结账域名白名单保持一致。
- **验证边界**：更新并执行安全头与 Checkout Kit 单元测试、全量 `pnpm test` 及 `pnpm build:dev`；真实浏览器端到端付款回归需部署后在正式结账域名复验。
