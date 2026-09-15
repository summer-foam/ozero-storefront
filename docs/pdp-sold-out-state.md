# PDP 缺货态（颜色/尺码划线置灰 + Sold out online 提示 + Sold Out）

> 2026-09-14 更新：启用到货提醒后，已选齐规格的真实 Shopify 缺货变体展示可点击的 Notify me，会员可订阅及取消，桌面/移动端共用流程。未配置功能和 mock 模式仍保持下文 Sold Out 禁用行为。订阅、库存触发、Resend 发送、两小时补查及上线步骤见 [会员到货提醒](back-in-stock.md)。下文“空实现/等待 Phase 2”的描述仅代表历史版本。

PDP 购买区按缺货数据渲染颜色 / 尺码的可选状态，并把加购按钮在售罄时切换为「Sold Out」。

## 效果

- **缺货颜色**：色块叠加半透明白遮罩 + 黑色对角划线（贯穿两头）。参照 lululemon PDP，缺货色**仍可点击**——选中后由下方「Sold out online」提示 + `Sold Out` 按钮承接；选中态黑环与遮罩/划线同时显示。选择框样式（偏移环 / hover 预选 / 缺货遮罩）详见 [`color-selector-frame.md`](color-selector-frame.md)。
- **缺货尺码**：尺码按钮文字置灰、描边变浅，叠加对角划线。与颜色一致（lululemon 式）：缺货尺码**仍可点击**，选中后由「Sold out online」提示 + `Sold Out` 承接；选中态深底白字与划线叠加显示。
  - 尺码可用性**相对当前已选颜色**计算 —— 切换颜色时，划线的尺码会随之重算。
- **Sold out online 提示**：颜色行与尺码行之间插入一条红底提示（`i-lucide-circle-alert` + “Sold out online.”），触发条件为「当前颜色整体售罄」**或**「已选颜色+尺码组合缺货」。
- **加购按钮**：售罄时文案为 **`Sold Out`**，暂时隐藏 `Notify Me` 文案；按钮显示禁用态，不会触发空操作。桌面面板按钮与移动端底部常驻条共用同一套状态。

## 实现

可用性数据来自 `ProductDetail.variants[]`，每个 `variant` 带 `available`（由后端 `stock > 0` 适配而来，见 `services/adapters/product.adapter.ts`）。所有派生状态集中在共享的购买控制器里，桌面/移动端从同一数据源读取，行为天然一致。

### 涉及文件

| 文件 | 职责 |
|---|---|
| `utils/variant.ts`（改） | 新增两个纯函数：`isColorAvailable(variants, colorId)`（某颜色是否还有任一在售尺码）、`isSizeAvailableForColor(variants, colorId, sizeId)`（指定颜色+尺码组合是否在售）。无 variants 时一律视为可用。 |
| `composables/useProductPurchase.ts`（改） | 新增派生态：`unavailableColors`（整体售罄的颜色 id）、`unavailableSizes`（当前所选颜色下缺货的尺码 id）、`soldOutOnline`（提示开关）、`isNotifyMode` 与 `notifyMe()`；售罄时 `addLabel` 展示 `Sold Out`，并调整优先级使整色售罄时即便未选尺码也展示售罄文案。 |
| `components/product/ColorSelector.vue`（改） | 新增 `unavailable: string[]` prop；缺货色块置灰 + 对角划线。**lululemon 式更新**：缺货色不再 `disabled`，仍 emit 选中，交由购买区提示 + Sold Out 承接。 |
| `components/product/SizeSelector.vue`（改） | 新增 `unavailable: string[]` prop；缺货尺码置灰 + 对角划线。**lululemon 式更新**：缺货尺码不再 `disabled`，仍 emit 选中，交由购买区提示 + Sold Out 承接。 |
| `components/product/ProductPurchasePanel.vue`（改） | 向两个选择器透传 `unavailable*`；在颜色/尺码之间渲染 `soldOutOnline` 红底提示；售罄时按钮禁用。 |
| `app/pages/product/[slug].vue`（改） | 移动端底部常驻按钮套用同一 notify 态逻辑。 |
| `services/mock/product.mock.ts`（改） | 新增一个全尺码 `stock: 0` 的演示颜色（`ivy` / Ivy Grove），用于展示「整色划线 + 提示」路径；标注 `TODO(backend)`，接入真实库存后删除。 |

### 缺货态判定

- 颜色售罄 = 该颜色下所有尺码 variant 均 `available === false`。
- 尺码缺货（针对已选颜色）= `findVariant(已选颜色, 该尺码)?.available !== true`（无匹配组合也视为缺货）。
- `soldOutOnline` = 已选颜色整体售罄 **或**（已选尺码 && 该组合不可加购）。
- `isNotifyMode` 与 `soldOutOnline` 同源；当前 mock 首发隐藏回货通知，因此售罄和未选尺码时按钮均维持禁用态。

### 为什么划线用绝对定位的 `span`

色块为圆形、尺码为方形，对角线长度大于边长，用一个 `absolute` + `rotate` + `w-[140%~150%]` 的 1px `span` 覆盖即可稳定贯穿；`pointer-events-none` 避免遮挡点击判定（点击拦截已在 `@click` 中处理）。尺码按钮保留 `overflow-hidden` 裁掉溢出；颜色色块为强调「划线穿过两头」已移除 `overflow-hidden`，让对角线溢出色块边缘（见 [`color-selector-frame.md`](color-selector-frame.md)）。

## 验证

- `pnpm test` 通过（含库存上限、售罄禁用和 `utils/variant.ts` 单元测试）。
- `pnpm build:dev` 通过。
- 演示数据下：选中 `Ivy Grove` 颜色 → 色块划线、提示出现、按钮为 `Sold Out`；选中 `Black` + `L`（`stock: 0`）→ `L` 划线、提示出现、按钮为售罄态；切换颜色后缺货尺码随之重算。
