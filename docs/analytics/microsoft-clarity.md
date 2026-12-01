# Microsoft Clarity 行为热力图与轨迹接入指南

本文档说明 OZERO 店面接入 **Microsoft Clarity** 的前端隐私保护机制与 GTM 后台配置步骤。Clarity 用于补齐 GA4 无法覆盖的**点击热力图、滚动深度热力图与单用户页面行程回放**，与现有 GA4 转化漏斗互补。

## 1. 架构与边界

- **项目标识**：当前 Clarity Project ID 为 `zm1lkud81z`（公开前端标识，与 `G-91VYTDNK7B` 一样仅填在 GTM 标签配置中，不新增 Nuxt 环境变量）。
- **加载方式**：通过现有 GTM 容器（`GTM-NC2VH8NF`）的官方模板 **Microsoft Clarity - Official** 挂载，**不在 Nuxt 中新增第三方统计插件或依赖**。
- **隐私门控复用**：复用现有 `Shopify Customer Privacy API` → `app/plugins/analytics.client.ts` → `dataLayer`（`ozero_consent_update` / `ozero_analytics_ready`）链路。访客同意 `analytics` 前不加载 GTM 与 Clarity；加载后 Clarity 自动识别 GTM 的 Google Consent Mode（`analytics_storage` / `ad_storage`），并在后续权限变更时由前端 `consentv2` 同步。
- **采集边界**：覆盖 Nuxt 店面内所有公开购物路径（首页、分类、搜索、商详、购物车、内容与政策页）；不跨入 Shopify Hosted Checkout 录制支付过程。

## 2. 前端已实现的隐私保护

为兼顾**公开页面清晰可读**与**客户隐私零泄漏**，前端已在代码中落地方案二（GTM + 前端私密页自动脱敏）：

1. **私密路由自动全页脱敏（`data-clarity-mask="true"`）**
   - 规则集中在 `services/analytics/privacy.ts` 的 `isClarityMaskedPath(pathname)`，自动识别英文、`/ja`、`/ko` 下的私密路由：`/account`、`/auth`、`/login`、`/register`、`/forgot-password`、`/orders`、`/payment`、`/shopify`、`/checkout`、`/private`（非法 URL 编码也保守遮罩）。
   - `app/app.vue` 同时在两处绑定 `data-clarity-mask="true"`：
     - `useHead` 的 `bodyAttrs`：覆盖首屏 SSR、Clarity SPA 重启以及挂载在 `<body>` 下的 Toast / 弹窗等 Teleport 内容；
     - 私密页的 `<div v-if="isClarityMaskedRoute" data-clarity-mask="true" class="contents">` 包裹层：确保 SPA 切入私密路由瞬间由新挂载 DOM 节点立即触发 Clarity 遮罩，避免重启延迟窗口漏帧。
   - 公开页面（如 `/`、`/collections/*`、`/product/*`、`/best-sellers`、`/new-arrivals`、`/search/*`、`/cart`、`/size-guide`、`/blog/*` 等）不加遮罩，在 Clarity Balanced 模式下可清晰看到商品文案、按钮与点击分布。
2. **Consent API v2 权限同步**
   - `services/analytics/clarity.ts` 提供 `syncClarityConsent(permissions)`，并在 `app/plugins/analytics.client.ts` 的 `applyPermissions` 中调用。
   - 仅当浏览器已由 GTM 加载 `window.clarity` 时，才调用 `window.clarity('consentv2', { ad_Storage, analytics_Storage })`；未加载时为空操作，不创建全局桩函数、不发起网络请求。
   - 当访客在页脚 **Cookie Settings** 撤回分析同意时，Clarity 会立即收到 `denied` 信号并清除 `_clck` / `_clsk` Cookie，切换至无 Cookie 模式。

## 3. 开通与 GTM 配置步骤

### 第 1 步：确认 Clarity 后台脱敏与同意模式（Project ID：`zm1lkud81z`）

1. 打开 Clarity 项目设置（`https://clarity.microsoft.com/projects/view/zm1lkud81z/settings/overview`），核对站点域名为 `https://ozero.com`。
2. 进入 **Settings → Masking**，将 **Masking mode** 设为 **Balanced**（平衡模式）：
   - 所有输入框、下拉框和邮箱/数字等敏感信息自动打码；
   - 公开页商品标题和按钮保持清晰；
   - 私密页由前端 `data-clarity-mask="true"` 自动覆盖为全页打码。
3. 进入 **Settings → Setup → Cookies**，将默认 Cookie 开关设为 **OFF**（启用 Consent Mode，满足 EEA / UK / CH 自 2025-10-31 起的强制同意信号要求）。
4. （推荐）进入 **Settings → Setup → Google Analytics**，关联现有 GA4 数据流（`G-91VYTDNK7B`），以便在 Clarity 后台与 GA4 互相跳转查看。

### 第 2 步：在 GTM（`GTM-NC2VH8NF`）挂载官方 Clarity 标签

> **注意**：官方模板属于 GTM Community Template Gallery 签名模板，请直接在 GTM 界面添加，不要手工向 `docs/analytics/gtm/ozero-test-container.json` 伪造 `cvt_` 模板实体。

1. 打开 GTM 工作区（容器 `GTM-NC2VH8NF`），点击 **Tags → New**，命名为 `Clarity - Base`。
2. **Tag Configuration**：点击 **Discover more tag types in the Community Template Gallery**，搜索并选择 **Microsoft Clarity - Official**，添加到工作区。
3. 在 **Clarity Project Id** 中填入：`zm1lkud81z`。
4. 展开 **Advanced Settings → Consent Settings**：
   - 选择 **Require additional consent for tag to fire**；
   - 添加 **`analytics_storage`**。
5. **Triggering**：选择现有自定义事件触发器 **`CE - ozero_analytics_ready`**（**严禁**选择 `All Pages`）。
6. 保存后进入 **Preview（Tag Assistant）** 完成下节验收，确认无误再提交并发布新版本（例如 `GA4 + Clarity`）。

## 4. 验收检查清单

1. **同意前零请求**：打开无痕窗口访问首页，不操作 Cookie 弹窗，确认 Network 中没有 `clarity.ms` 请求，Cookie 中无 `_clck` / `_clsk`。
2. **同意后正常加载**：点击接受分析 Cookie，确认 `CE - ozero_analytics_ready` 触发 `Clarity - Base`，`https://www.clarity.ms/tag/zm1lkud81z` 返回 200，并在 Console 执行以下命令确认权限状态：
   ```js
   clarity('metadata', (d, upgrade, consent) => {
     console.log('consentStatus:', consent)
   }, false, true, true)
   ```
   预期 `analytics_storage` 为 `"GRANTED"`。
3. **私密路由脱敏验证**：
   - 在首页与 PDP 检查 `document.body.getAttribute('data-clarity-mask')` 为 `null`；
   - 通过站内跳转进入 `/login`、`/account`、`/orders/track`、`/ja/orders/track`，确认 `document.body.getAttribute('data-clarity-mask') === 'true'` 且页面内容包裹在 `[data-clarity-mask="true"]` 内；
   - 返回首页，确认 `data-clarity-mask` 属性已移除。
4. **撤回同意清除 Cookie**：在页脚打开 **Cookie Settings** 关闭分析权限并保存，确认 Clarity 收到 `consentv2` 的 `analytics_Storage: "denied"`，且 `_clck` / `_clsk` Cookie 被清除。
5. **Clarity 后台回放抽检**：等待约 30 分钟后，在 Clarity 后台抽查首页/PDP 热力图与回放是否清晰，以及 `/account`、`/orders/track` 页面内容是否全部呈现为遮罩字符（`•`）。
