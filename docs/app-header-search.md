# 顶栏搜索入口

`components/layout/AppHeader.vue` 按响应式布局提供不同的搜索入口：

- 桌面端（`md` 及以上）显示只读搜索输入框，不再重复显示独立的放大镜搜索按钮。鼠标点击或键盘聚焦该输入框时，会通过 `ui.openSearch()` 打开全局 `SearchModal`。
- 移动端（小于 `md`）没有搜索输入框，因此保留放大镜按钮；点击后继续通过 `ui.openSearch()` 打开 `SearchModal`。
- 账户、购物车、购物车数量标记和透明 Hero 顶栏样式不受此差异影响。

关键词输入、热门词、推荐商品和搜索提交统一由 `SearchModal` 负责。桌面顶栏输入框只是入口，不维护第二份关键词状态；弹窗提交后继续通过 `buildSearchPath()` 进入 `/search` 或 `/search/{keyword}`。

桌面入口会在打开弹窗前主动释放自身焦点。这样 `UModal` 关闭并恢复焦点时不会重新触发顶栏输入框的 focus 处理，从而避免弹窗关闭后立即再次打开。

维护顶栏动作时，应同步检查 `desktopActions` 与 `mobileActions`，避免重新引入重复入口或移除移动端唯一的搜索入口。

## 验证

```bash
pnpm test -- test/unit/components/layout/AppHeader.interaction.test.ts test/unit/components/layout/AppHeader.test.ts test/unit/components/search/SearchModal.test.ts
pnpm test
pnpm typecheck
pnpm build:dev
```
