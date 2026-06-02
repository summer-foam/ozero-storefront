# Tailwind CSS v4 内容扫描配置

## 问题

在 Nuxt 4 + `@nuxt/ui` v4（Tailwind CSS v4）项目中，自定义组件的 Tailwind 工具类不生成 CSS，导致页面样式与设计稿完全不符。

具体表现：
- `bg-[#1a1a1a]` 等任意值背景不渲染
- `bg-neutral-100`、`bg-gradient-to-br` 等标准色彩/渐变类失效
- `aspect-[3/4]`、`aspect-video` 等宽高比类不起作用
- 大量布局和色彩类只有 `@nuxt/ui` 内部组件的才生效

## 原因

**Tailwind v4 的工作机制与 v3 不同**。v3 通过 `tailwind.config.js` 的 `content` 字段指定扫描路径；v4 改为依赖 Vite 模块图自动发现文件——只扫描与 CSS 入口文件有依赖关系的文件。

Nuxt 使用自动注册机制（`components/`、`pages/`、`layouts/` 均通过 `nuxt.config.ts` 注册，不产生 `import` 语句），这些文件不在 CSS 入口的模块图里，因此 Tailwind v4 扫描不到。

`@nuxt/ui` 内部组件走的是 `@import "@nuxt/ui"` 依赖链，能被扫描到，这就是为什么 `@nuxt/ui` 自带组件样式正常而业务组件样式缺失。

## 解决方案

在 CSS 入口文件（`app/assets/css/main.css`）里用 `@source` 指令显式声明扫描路径：

```css
@import "tailwindcss";
@import "@nuxt/ui";

@source "../../../components/**/*.vue";
@source "../../pages/**/*.vue";
@source "../../layouts/**/*.vue";
@source "../../../stores/**/*.ts";
```

路径相对于 CSS 文件自身（`app/assets/css/main.css`）：

| 目标目录 | 相对路径 |
|---|---|
| `components/` (根目录) | `../../../components/**/*.vue` |
| `app/pages/` | `../../pages/**/*.vue` |
| `app/layouts/` | `../../layouts/**/*.vue` |
| `stores/` (根目录) | `../../../stores/**/*.ts` |

## 诊断方法

怀疑 Tailwind v4 扫描缺失时，在浏览器控制台运行：

```js
// 检查总 CSS 规则数（正常项目应该 > 300）
let total = 0;
for (const s of document.styleSheets) {
  try { total += [...s.cssRules].length; } catch(e) {}
}
console.log('Total CSS rules:', total);

// 测试某个类是否生效
const el = document.createElement('div');
el.className = 'bg-neutral-100';
document.body.appendChild(el);
console.log(getComputedStyle(el).backgroundColor); // transparent = 未生成
el.remove();
```

规则数极少（本项目修复前只有 136 条）或背景色返回 `transparent` / `rgba(0,0,0,0)`，即可确认扫描缺失。

## 注意事项

- `@source` 路径使用 glob 语法，相对于 CSS 文件位置
- 动态拼接的类名（`:class="item.bgClass"`）也需要对应的源文件被扫描，类名字符串必须完整出现在源文件中，不能运行时拼接
- 新增组件目录时记得同步更新 `@source` 列表
