# 顶栏搜索入口

`components/layout/AppHeader.vue` 在桌面端和移动端均提供单个放大镜搜索图标入口：

- 桌面端（`md` 及以上）显示独立的放大镜搜索按钮，不显示搜索输入框或占位文字。点击按钮或用键盘 Enter / 空格激活时，通过 `ui.openSearch()` 打开全局右侧搜索侧栏 `SearchModal`。
- 移动端（小于 `md`）同样保留放大镜按钮，打开全宽搜索侧栏。
- 账户、购物车、购物车数量标记和透明 Hero 顶栏样式不受此差异影响。

关键词输入、热门词、推荐商品和搜索提交统一由 `SearchModal` 负责。该组件内部使用右侧 `USlideover`：桌面端最大宽度为 560px，移动端占满可用宽度，顶部搜索表单固定，发现内容独立滚动。顶栏搜索图标只是入口，不维护第二份关键词状态；侧栏提交后继续通过 `buildSearchPath()` 进入 `/search` 或 `/search/{keyword}`。

桌面入口保留焦点，通过点击、Enter 或空格打开侧栏；单纯聚焦不会打开。侧栏记录打开前的活动元素，并在关闭时恢复该元素的焦点（仅当元素仍在文档中）。这样 Escape 或关闭按钮可以将焦点返回入口，同时避免恢复焦点导致侧栏再次打开。侧栏打开时把初始焦点放到关闭按钮，而不是搜索输入框；这既让键盘焦点留在侧栏内部，也避免移动端键盘自动弹出。

维护顶栏动作时，应同步检查 桌面端 `desktopActions`（全部动作）与 `mobileActions`（排除账户），避免重新引入重复入口或移除移动端唯一的搜索入口。

## 验证

```bash
pnpm test -- test/unit/components/layout/AppHeader.interaction.test.ts test/unit/components/layout/AppHeader.test.ts test/unit/components/search/SearchModal.test.ts
pnpm test
pnpm typecheck
pnpm build:dev
```
