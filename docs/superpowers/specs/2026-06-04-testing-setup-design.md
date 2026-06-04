# 测试方案设计 — OZERO Storefront

- **日期**: 2026-06-04
- **状态**: 已批准，待写实现计划
- **作者**: Ryo + Claude

## 目标

为项目补上测试手段。首版建立**轻量安全网**，优先锁住「后端字段 → 前端稳定类型」的纯函数边界，投入小、回报高、零 flaky。配置一步到位，支持以后扩展到组件测试，无需重构。

## 范围

### 首版覆盖（本次实现）

纯函数层，全部无 Nuxt 运行时、无 DOM 依赖：

**Adapters（7个）** — `services/adapters/`
- `product.adapter.ts` (`mapProductCard`, `mapProductDetail`)
- `cart.adapter.ts` (`mapCartItem`, `mapCart`)
- `category.adapter.ts`
- `checkout.adapter.ts`
- `blog.adapter.ts`
- `home.adapter.ts`
- `search.adapter.ts`

每个 adapter 测试需覆盖：
- 后端字段名 → 前端稳定类型的映射
- fallback 链（如 `keyName ?? slug ?? id`）
- 缺失/空数据时的默认值
- `String()` / `Number()` 类型强制转换
- 数组字段在非数组输入时退化为 `[]`（如 `mapCart`）

**Utils（6个）** — `utils/`
- `price.ts` (`formatPrice` — `Intl` 货币格式，含自定义 currency)
- `route.ts` (`productRoute`)
- `image.ts` (`normalizeImageUrl` — placeholder fallback)
- `guards.ts` (`isRecord` — 类型守卫，含 null/array/对象边界)
- `schema.ts` (`compactObject` — 去除 undefined/null)
- `seo.ts` (`buildPageTitle`)

### 明确不在首版范围（YAGNI，记录于路线图）

- 组件测试（`components/`）
- composables / Pinia stores 测试
- server/api 路由测试
- E2E（Playwright）
- CI pipeline 集成

## 工具与依赖

Nuxt 感知配置，以便未来扩展组件/composable 测试。

新增 devDependencies：
- `vitest`
- `@nuxt/test-utils`（提供 `defineVitestConfig`）
- `@vue/test-utils`（未来组件测试用）
- `happy-dom`（Nuxt 环境的 DOM 实现，备好待用）

### 配置

根目录 `vitest.config.ts`，使用 `@nuxt/test-utils/config` 的 `defineVitestConfig`：
- **默认 `environment: 'node'`** — 纯函数跑得最快
- `include` 指向 `test/**/*.{test,spec}.ts`
- 未来需要 Nuxt 运行时的测试文件，在文件顶部加 docblock `// @vitest-environment nuxt` 即可切换，无需改全局配置

## 目录结构

```
test/
  unit/
    adapters/
      product.adapter.test.ts
      cart.adapter.test.ts
      category.adapter.test.ts
      checkout.adapter.test.ts
      blog.adapter.test.ts
      home.adapter.test.ts
      search.adapter.test.ts
    utils/
      price.test.ts
      route.test.ts
      image.test.ts
      guards.test.ts
      schema.test.ts
      seo.test.ts
```

镜像源码路径，与现有分层架构一致。

## package.json 脚本

- `"test": "vitest run"` — 单次运行（钩子/CI 用）
- `"test:watch": "vitest"` — 开发时监听

## 提交前自动跑测试（Claude Code PreToolUse 钩子）

在 `.claude/settings.json` 配置 PreToolUse 钩子，匹配 `Bash` 工具：

- 钩子脚本 `.claude/hooks/pre-commit-test.mjs`（node 写，跨平台可靠）：
  1. 从 stdin 读取钩子输入 JSON，取 `tool_input.command`
  2. 若命令包含 `git commit`，先执行 `pnpm test`
  3. 测试通过 → 退出码 0，放行提交
  4. 测试失败 → 退出码 2，阻止提交，并把失败输出写到 stderr 回传给 Claude，让其先修复
  5. 非 git commit 命令 → 直接放行（退出码 0）
- 仅约束 Claude 发起的提交；零额外 git/husky 依赖
- 注意：脚本须只在检测到 `git commit` 时才跑测试，避免拖慢所有 Bash 调用

## CLAUDE.md 更新

在 Commands 段补充：
- `pnpm test` — 运行单元测试（当前质量门禁之一）
- `pnpm test:watch` — 开发时监听
- 说明：提交前 PreToolUse 钩子会自动运行 `pnpm test`，失败则阻止提交

## 测试路线图文档

新建 `docs/testing-roadmap.md`，记录：
- **已完成**：本次的安全网范围（7 adapters + 6 utils）、工具配置、钩子
- **扩展机制**：组件测试如何接入（`// @vitest-environment nuxt` docblock + `@vue/test-utils` 已装），目录约定
- **待办（按优先级）**：组件测试 → composables/stores → server/api → E2E → CI 集成
- 目的：未来加组件测试时，能立刻知道现在做了什么、机制怎么用、下一步做什么

## 验证标准

- `pnpm test` 全绿
- `pnpm build:dev` 仍通过（确认测试依赖未破坏构建）
- 故意改坏一个 adapter 字段映射 → 对应测试失败（确认安全网真的在工作）
- 模拟 `git commit` 触发钩子 → 测试失败时提交被阻止
