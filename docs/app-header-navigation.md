# 顶栏主导航布局

## 分类链接

顶栏主导航现直接由 Shopify **Content → Menus → Main menu**（`main-menu`）驱动，不再在 `useSiteChrome()` 中用 `config/header-navigation.ts` 覆盖；仅当 Shopify 菜单为空或接口不可用时回退到本地默认分类。桌面端限制最多展示 6 个一级链接（`MAX_DESKTOP_NAV_LINKS = 6`）并开启 `whitespace-nowrap` 防止三栏居中布局换行溢出；移动端抽屉展示完整菜单与子菜单。Shopify 无已发布博客文章时会自动隐藏博客链接。详见 [Shopify 运营可控性整合说明](shopify-operational-controllability.md)。

旧版静态兜底分类保留在 `config/header-navigation.ts`（供 mock 与异常回退）：

| 显示名称 | 分类路由 |
|---|---|
| Sport | `/collections/sport` |
| Winter | `/collections/winter-gloves` |
| Work | `/collections/work` |
| Beanie & Scarf | `/collections/beanie-scarf` |

链接定义在 `config/header-navigation.ts`。`useSiteChrome()` 在输出给布局前使用这组链接，因此 Shopify 菜单内容和本地备用数据都不会改变顶栏分类。Shopify 的公告和页脚菜单仍按原有数据流读取。Nuxt 的 `localePath()` 为分类路由添加当前语言前缀；分类名称保持上述英文文案。修改分类时需检查目标集合路由是否存在；相关测试位于 `test/unit/composables/useSiteChrome.test.ts`。

## 布局

`components/layout/AppHeader.vue` 使用响应式布局保证主导航相对顶栏容器居中：

- 小于 `md` 时继续使用 `flex` 与 `justify-between`，保持移动端 Logo 和操作按钮布局。
- `md` 及以上切换为 `1fr auto 1fr` 三栏 Grid：Logo、主导航和右侧操作区依次占据三栏。
- 两侧 `1fr` 轨道始终等宽，因此中间 `auto` 轨道中的主导航与容器几何中心重合，不受两侧内容宽度差异影响。
- 右侧操作区使用 `md:justify-self-end` 贴齐第三栏右侧。

维护顶栏时应保留三个直属子元素的顺序；增减右侧按钮不会改变主导航中心，但需要确认 `md` 宽度下三栏仍有足够空间。

## 国家入口与确认弹窗

桌面右侧的 `MarketSwitcher` 显示地球图标与当前国家代码，沿用 OZERO 的透明 Hero／普通顶栏配色。移动端菜单显示本地化国家名称和更改地区入口。

桌面和移动端共用 `MarketSelectionModal`。国家选择先保存在弹窗草稿中，确认后才切换；取消不改变当前国家，每次打开重新读取当前值。美国、日本、韩国均可选择并结账。移动菜单关闭动画结束后才打开国家弹窗，避免焦点陷阱重叠；关闭弹窗时焦点回到桌面入口或移动菜单按钮。异步同步、失败重试和路由保留规则见[国家切换文档](country-switcher.md)。

## 验证

```bash
pnpm test test/unit/components/layout/AppHeader.test.ts
pnpm test
pnpm build:dev
```
