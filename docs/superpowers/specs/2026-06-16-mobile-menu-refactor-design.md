# 移动端菜单重构设计 (lululemon 风格)

- **日期**: 2026-06-16
- **范围**: `components/layout/AppHeader.vue`(移动端顶部栏 + 全屏菜单)
- **参考**: lululemon 移动端菜单(全屏白底、三层信息架构)

## 背景与目标

现有移动端菜单使用 Nuxt UI 的 `USlideover` 侧边抽屉,内容为:主导航 7 项 + 三个动作按钮(Search/Account/Cart)。桌面端头部显示完整三图标 + 横向导航,而移动端头部**只显示汉堡按钮**——Search/Account/Cart 是 `md:flex`(仅桌面端可见),因此移动端用户只能通过菜单访问这些动作。

目标:参照 lululemon 移动端菜单,把菜单重构为**全屏覆盖层 + 三层信息架构**,同时不造成移动端功能回退。

## 关键决策(已与用户确认)

1. **结构方向**:搭建完整三层结构(主导航 / 次级功能区 / 底部地区货币),但**当前只显示主导航**,次级功能区与底部用 flag 隐藏,Phase 2 再开启。
2. **呈现方式**:全屏视觉,**底层仍用 `USlideover`**(配置成全屏覆盖层),复用其焦点陷阱、ESC 关闭、滚动锁定、无障碍能力——不手写覆盖层。
3. **主导航内容**:沿用现有 7 项,其中 **Sale 用品牌橙 `#ff6900` 强调**(对齐 lululemon 的红色活动项)。
4. **动作入口**:Search / Cart 加入**移动端顶部栏**(始终可见),菜单回归纯导航(最贴 lululemon)。Account 移入(被隐藏的)次级功能区。
5. **字体风格**:主导航**保留 OZERO 现有的全大写 + 字距**风格(不改 Title Case),字号从 `text-sm` 适度上调以贴合全屏留白观感。

## 详细设计

### 一、移动端顶部栏(`AppHeader.vue` template)

- 移动端右侧图标簇改为:`Search` + `Cart` + `Menu(汉堡)`,始终可见。
  - 复用现有 `actions` 数据中的 search / cart 项;新增的移动端图标行沿用现有的 `isTransparent` 透明/滚动态 class 逻辑。
  - `Account` 不出现在移动端顶部栏,移入菜单次级功能区。
- 桌面端(`md:`)保持不变:完整三图标 + 横向导航。

### 二、全屏菜单(`USlideover` 配置)

通过 `:ui` 将面板配置为全屏覆盖层:

- 面板宽度 `w-screen` / `max-w-full`,背景纯白不透明。
- 保留(`sr-only` 或可见)标题以满足无障碍;可见区使用自定义顶栏。
- 沿用 Nuxt UI 内置进出过渡;缓动统一使用 `ease-premium`(`var(--ease-premium)`)。

**菜单顶栏**:左侧 logo(深色版 `/logo/logo.svg`)+ 右侧关闭 X(`i-lucide-x`),对齐 lululemon。

**第 1 层 — 主导航(始终可见)**

- 容器:纵向排列,行间留白加大。
- 文字:`uppercase` + `tracking`(保留现有风格),字号约 `text-base`(较现有 `text-sm` 上调)。
- 7 项:Women / Men / Beanie & Scarf / Sport / Work / **Sale** / Blog。
  - `Sale` 用品牌橙 `text-brand`(`#ff6900`)强调。
- 点击任一项关闭菜单(沿用现有 `@click` 与路由变化自动关闭逻辑)。
- (可选)主导航项轻微依次淡入(staggered),保持克制。

**第 2 层 — 次级功能区(flag 隐藏)**

- 小字号、间距更大。
- 项目(对应未建路由处留 `TODO`):
  - Account → `/account`(路由未建,TODO)
  - My Orders → 订单页(未建,TODO)
  - Saved Items → 收藏(未建,TODO)
  - Help & Support → 帮助/联系(未建,TODO)

**第 3 层 — 底部(flag 隐藏)**

- 🌐 US (USD) — Change Location(地区/货币切换)。
- 整体留 `TODO`:地区/货币切换 Phase 2 实现。

### 三、隐藏控制

- 单个常量 `SHOW_UTILITY_SECTIONS = false`(组件 `<script setup>` 内),用 `v-if` 同时控制第 2、3 层。
- Phase 2 改为 `true` 即可开启;在常量处与各占位路由处留 `TODO` 注释。

## 不在本次范围内 (YAGNI)

- 购物车数量角标(badge)。
- 真实的 Account / Orders / Saved Items / Help 页面与路由。
- 真实的地区/货币切换逻辑。
- 搜索弹窗(`SearchModal` 仍为 stub,Search 图标仅翻转 `ui.isSearchOpen` 标志,沿用现状)。

## 验收标准

- 移动端顶部栏可见 Search / Cart / Menu 三个图标;桌面端不变。
- 点击 Menu 打开**全屏白底**菜单,顶栏含 logo + 关闭 X。
- 主导航 7 项以现有大写+字距风格、加大字号/留白显示;Sale 为品牌橙。
- 次级功能区与底部在 `SHOW_UTILITY_SECTIONS = false` 时不渲染。
- ESC / 点关闭 / 路由变化均能关闭菜单;焦点陷阱与滚动锁定正常。
- `pnpm test` 通过;`pnpm build:dev` 构建通过。
