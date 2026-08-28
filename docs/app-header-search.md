# 顶栏搜索入口

`components/layout/AppHeader.vue` 按响应式布局提供不同的搜索入口：

- 桌面端（`md` 及以上）显示只读搜索输入框，不再重复显示独立的放大镜搜索按钮。鼠标点击或键盘聚焦该输入框时，会通过 `ui.openSearch()` 打开全局右侧搜索侧栏 `SearchModal`。
- 移动端（小于 `md`）没有搜索输入框，因此保留放大镜按钮；点击后继续通过 `ui.openSearch()` 打开全宽搜索侧栏。
- 账户、购物车、购物车数量标记和透明 Hero 顶栏样式不受此差异影响。

关键词输入、热门词、推荐商品和搜索提交统一由 `SearchModal` 负责。该组件内部使用右侧 `USlideover`：桌面端最大宽度为 560px，移动端占满可用宽度，顶部搜索表单固定，发现内容独立滚动。桌面顶栏输入框只是入口，不维护第二份关键词状态；侧栏提交后继续通过 `buildSearchPath()` 进入 `/search` 或 `/search/{keyword}`。

桌面入口会在打开侧栏前主动释放自身焦点。这样 `USlideover` 关闭并恢复焦点时不会重新触发顶栏输入框的 focus 处理，从而避免侧栏关闭后立即再次打开。侧栏打开时把初始焦点放到关闭按钮，而不是搜索输入框；这既让键盘焦点留在侧栏内部，也避免移动端键盘自动弹出。

维护顶栏动作时，应同步检查 `desktopActions` 与 `mobileActions`，避免重新引入重复入口或移除移动端唯一的搜索入口。

## 验证

```bash
pnpm test -- test/unit/components/layout/AppHeader.interaction.test.ts test/unit/components/layout/AppHeader.test.ts test/unit/components/search/SearchModal.test.ts
pnpm test
pnpm typecheck
pnpm build:dev
```
