# PDP 代办事项（变体 / 价格 / 库存）

> 2026-09-14：本次仅更新到货提醒实现与上线待办。其余条目保留历史记录，不代表当前 Shopify 接入和尺码指南的最新进度。

PDP 商品详情页「规格·颜色·尺码 + 价格·库存·折扣」相关的待办清单。已完成的功能见各自的特性文档；本文件只记录**尚未完成、需要后续补充**的事项，按优先级排列。

> 现状基线：基础信息（标题 / 价格 / 划线价 / 库存状态）、变体选择、库存上限和 Add to Bag 均已实现并通过测试，但**数据仍来自 Mock**（`composables/useProductDetail.ts` + `services/mock/product.mock.ts`），真实后端尚未接入。

相关特性文档：
- 划线价 / 折扣：[`pdp-pricing-discount.md`](pdp-pricing-discount.md)
- 缺货态：[`pdp-sold-out-state.md`](pdp-sold-out-state.md)
- 颜色选择器：[`color-selector-frame.md`](color-selector-frame.md)
- 移动端购买区：[`pdp-mobile-purchase.md`](pdp-mobile-purchase.md)
- Details 功能区：[`pdp-details-feature.md`](pdp-details-feature.md)
- SEO：[`pdp-seo.md`](pdp-seo.md)
- 后端接入总览：[`backend-integration-checklist.md`](backend-integration-checklist.md)

---

## P0 — 接入真实后端（阻塞项）

- [ ] **替换 Mock 数据源**。新建 `services/api/product.ts`，封装 `GET /api/product/GetProductDetailDataSource`（见 [`api-schemas/product.md`](api-schemas/product.md)），在 `composables/useProductDetail.ts:6` 用它替换 `fetchRawProduct`；用 `NUXT_PUBLIC_USE_MOCK` 控制 Mock/真实切换（与首页一致）。接通后删除 `services/mock/product.mock.ts`。
- [ ] **重写变体的颜色/尺码映射**。真实接口用 `productSKUSpecValues` + `productSKUSpecs`（动态规格 key-value），**不是** Mock 里扁平的 `colorId` / `sizeId`。`services/adapters/product.adapter.ts` 的 `mapProductDetail` 需据此重写颜色/尺码/variant 的拼装逻辑。
- [ ] **核对库存字段口径**。Mock 用 `stock > 0` 推导 `available`；确认真实接口的库存字段名（`stockQuantity`）与「售罄」判定是否一致。
- [ ] **未知 slug 真 404**。Mock 已对未知 slug 返回 `null`→404；确认真实接口 404/异常时页面仍走 `error.vue`。

## P0 — 折扣字段口径核对

- [ ] **`discountPercentage` 是整数还是小数？** 当前按整数处理（`20` → `-20%`）。若后端返回 `0.2`，需在 adapter 层换算。
- [ ] **`originalPrice` 语义确认**。是「原价 / 划线价」还是「指导价 / 吊牌价」？确认与现价的展示关系。
- [ ] **多 SKU 价格区间**。未选齐规格时是否显示价格区间（如 `HK$380 – HK$440`）？当前未选齐时显示 default SKU 价。需产品确认。

## P1 — 尚未利用的字段 / 展示决策

- [ ] **`discountAmount`「省多少」展示**。已在 `types` / adapter 层归一化备用，但 UI 未展示。若需「Save HK$100」需补一处 UI + composable 派生（`savingsLabel`）。
- [ ] **活动级促销接入**（另一套体系，需产品确认 Phase 1 是否纳入）：
  - `flashSaleDetail.flashSaleProduct.price`（闪购价 + 倒计时）
  - `promotionalOffersValue` / `showGlobalDiscount` / `globalDiscountDesc`（全局促销）
  - `productPortfolioVM.discountType/discountValue`（组合优惠）
  - `utmDiscountAmount` / `utmDiscountName` / `utmDiscountValue`（推广券，随 `utm_campaign` query）
- [ ] **预售态**。接口含 `isPreSale` / `preSaleDesc`，PDP 暂未处理。

## P1 — 交互补全（现有占位）

- [x] **Notify Me 回货通知代码**。已实现仅会员按规格订阅、Shopify 私有记录、库存 webhook、两小时补查、Resend 发送及取消管理，见 [back-in-stock.md](back-in-stock.md)。
- [ ] **到货提醒上线激活**。发布 Shopify 定义/权限/webhook，验证 Resend 自有发送域名，配置单 Node 进程后完成指定测试会员真实收件验收，再启用功能和发送开关。
- [ ] **Size Guide 弹窗**。`components/product/ProductPurchasePanel.vue` 的 `onOpenSizeGuide()` 为 `TODO(phase2)` 空实现；接口含 `sizeChart` / `wapSizeChart` 字段可用。

## P2 — 视觉 / 体验确认

- [ ] **折扣标签视觉**。当前复用售罄红（`#FDE8E8` / `#D32F2F`）。请设计确认是否要独立促销色。
- [ ] **多币种**。`originalPrice` 与现价同币种格式化，无额外处理；多币种切换属 P2（见 [`i18n-roadmap.md`](i18n-roadmap.md)）。

## 测试补充

- [ ] 接真实 adapter 后，为「动态规格 → 颜色/尺码/variant」的新映射补 `test/unit/adapters/product.adapter` 用例。
- [ ] 为 `useProductPurchase` 的 `originalPriceLabel` / `discountLabel` / `hasDiscount` 补 composable 测试（需 `// @vitest-environment nuxt`）。

---

_最后更新：2026-06-26。完成一项后请勾选并在对应特性文档补充说明。_
