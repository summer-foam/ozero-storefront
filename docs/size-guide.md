# Size Chart 与 Size Guide

商品页的 **Size Chart** 入口打开尺码弹窗；独立页面为 `/size-guide`，日文为 `/ja/size-guide`。弹窗中的完整指南链接进入独立页面，咨询入口复用 `/contact`。

面包屑层级为 **Home → FAQ → What size am I?**，FAQ 链接到本地化的 `/faq`；Breadcrumb JSON-LD 使用同一层级。页面标题仍为 Size Guide，路由保持 `/size-guide`。

## 数据来源与适用范围

数据来自项目负责人于 **2026-09-14** 提供并确认的「尺码测量推荐表」，原图存档：

![OZERO 尺码测量推荐表](assets/size-guide-source.jpg)

负责人确认：适用于全部商品；正式商品上架时将按表内尺码提供选项。当前实现不会把测试商品的 S/M/L 自动转换成数字，也不会改写商品变体或购物车选择。

运行时唯一数据源为 Shopify Metaobject **`ozero_size_guide_row`**，前端稳定类型见 `types/size-guide.ts`。初始数据共有儿童 4 行、女款 5 行、男款 6 行，显示身高、体重和推荐尺码。后台更新会同时用于弹窗和指南页。

`data/size-guide.seed.ts` 和 `shopify/size-guide/initial-entries.json` 仅记录初始迁移数据并供测试使用，不作为运行时回退数据。日常维护请直接更新 Shopify。

- 原始单位为 cm / kg。英制按 `1 in = 2.54 cm`、`1 lb = 0.45359237 kg` 换算，显示一位小数；每次从原始公制值计算。
- 单元素范围表示 `+`，例如 `[190]` 显示 `190+`。
- 女款和男款各自的 22 码属于不同推荐组，保留独立行。
- 男款 26 码为 190cm+/95kg+；27 码为 190cm+/100kg+。这些重叠范围与原图一致，不推导互斥边界，不自动推荐或选择商品尺码。
- 没有对应身高／体重组合、位于边界或需要确认合身度时，引导用户联系现有客服页面。

## 组件与交互

- `components/help/SizeChart.vue`：Nuxt UI `UModal`，默认插槽提供触发按钮，保留焦点锁定、Escape／遮罩／关闭按钮退出和触发器焦点返回。桌面最大宽 750px，手机全屏，正文可滚动，跳转路由后关闭。可选 `initialCategory` 指定弹窗初始分类；活动购买页传 `men`，其他入口仍默认儿童组。
- `components/help/SizeGuide.vue`：默认展示三组完整表格与测量说明；`compact` 模式提供尺码表／测量方法标签及三组分类按钮。分类和单位使用本地状态，切换标签保留单位与分类。
- `SizeGuideTable.vue`：语义化表格，共享数据与换算方法。无需依赖 API。
- `SizeGuideUnits.vue`：公制／英制切换。
- `SizeGuideMeasure.vue`：身高、体重测量步骤与比对说明。
- `SizeGuideStatus.vue`：加载状态、读取失败／空表说明和重试入口；读取失败时隐藏旧表数值。
- `SizeSelector.vue`：在允许显示指南的场景中渲染 `SizeChart`；购物车规格编辑的 `hideSizeGuide` 行为保持有效。
- `app/pages/size-guide.vue`：使用当前站点布局、导航、MiSans 字体、黑白灰与品牌橙；提供分类锚点、客服入口、本地化 SEO、canonical、Open Graph 和 Breadcrumb JSON-LD。

翻译集中在 `i18n/locales/{en,ja,ko}/commerce.json` 的 `commerce.sizing`。当前启用的英日文市场使用同一份数值；韩文词典同步维护供已有配置使用。

## Shopify 后台维护

已于 2026-09-14 在 **ozero-store.myshopify.com** 创建定义与 15 条 Active 记录，定义 ID：`gid://shopify/MetaobjectDefinition/24549392519`。

进入 [Shopify 尺码记录](https://admin.shopify.com/store/ozero-store/content/metaobjects/entries/ozero_size_guide_row)，或「内容 → 元对象 → OZERO Size Guide Row」。每条记录表示一个分类中的一个尺码，示例句柄为 `children-14`、`women-22`、`men-22`。

| 字段 | 类型／要求 | 维护说明 |
| --- | --- | --- |
| `label` | 必填文本 | 后台显示名，例如 Men / 26 |
| `category` | 必填枚举文本 | children、women、men |
| `size` | 必填正整数 | 推荐尺码；同组内不得重复 |
| `height_min_cm` | 必填正小数 | 身高下限，cm |
| `height_max_cm` | 可选正小数 | 身高上限；留空显示 + |
| `weight_min_kg` | 必填正小数 | 体重下限，kg |
| `weight_max_kg` | 可选正小数 | 体重上限；留空显示 + |

保存后保持 **Active**。Draft 条目不向 Storefront 展示。上限不得小于下限；不要在数值字段填写单位或 `+`。前端固定按儿童、女款、男款排列，各组按尺码从小到大排列。新增商品仍需在商品的 Size 选项中维护可售变体；此尺码表只提供选码参考。

定义为 merchant-owned，允许商家和不同应用共享管理；Storefront 访问为 `PUBLIC_READ`，并启用 publishable capability。现有 Headless Storefront 凭据需有 `unauthenticated_read_metaobjects` 权限（当前店铺已实测可读）。定义配置留档于 `shopify/size-guide/definition.json`；迁移通过 `metaobjectDefinitionCreate` 和按句柄 `metaobjectUpsert` 执行。初始迁移文件不是日常同步脚本，重新写入前应先核对后台，避免覆盖商家后续更新。

## 数据链路与缓存

`页面／SizeChart 容器 → useSizeGuide → services/api/size-guide → /api/shopify/size-guide → services/shopify/size-guide → Shopify Storefront API → adapter → SizeGuideGroup[]`

- `SizeGuide` 等展示组件仅接受类型化 props，不读取 Shopify 原始字段。分类、尺码和范围全部在 adapter 中归一化；无效值或组内重复尺码会使请求失败，防止展示部分错误数据。
- Storefront 查询按游标取齐所有 Active 条目，检测异常游标；服务端使用现有私有 Shopify 配置，不向浏览器暴露凭据。
- 服务端结果缓存 60 秒，关闭 stale-while-revalidate；HTTP 响应为 `no-store`。客户端共用同一份 `useAsyncData` 状态及进行中的请求，以服务端 `fetchedAt` 判断 60 秒新鲜度。
- 商品弹窗在打开时读取；独立页在进入时读取。更新后台后，缓存到期再打开弹窗或重新进入页面即可读取更新；已经打开的表格不会定时跳变。
- 上游单次请求超时 10 秒，前端接口超时 15 秒，不自动重试。失败提供手动重试入口，不回退到初始本地表。
- Shopify 无记录时显示暂不可用；网络／配置／数据校验错误返回不含内部信息的 502／503。

## 参考实现

使用 Playwright CLI 检查了以下页面，借鉴交互结构；OZERO 的数值以负责人提供的原图为准：

- https://vuoriclothing.com/products/banks-session-short-unlined-7-olive-frontier ：MUI Dialog/Tabs，桌面居中弹窗、手机全屏，双标签及单位切换。
- https://vuori.kustomer.help/en_us/sizing-guide-B1gIWdsLw ：分类表格、测量说明与帮助入口。

本实现使用项目现有 Nuxt UI，不新增 MUI 或其他运行时依赖。原站模特信息、顾客合身度评分和服装测量图不适用于当前身高／体重数据，因此使用 OZERO 测量说明。

## 验证

自动测试：`pnpm test test/unit/utils/size-guide.test.ts` 覆盖换算、开放区间、分类行数与重复／重叠尺码。

`test/unit/components/help/SizeGuide.test.ts` 覆盖弹窗初始尺码表显示、分类和单位切换、往返测量标签后保留状态。标签通过显式 `v-model` 初始化为 `chart`，避免未选择标签时显示空白内容。

完整检查：`pnpm test`、`pnpm build:dev`。

Metaobject 集成测试：`test/unit/services/adapters/shopify-size-guide.adapter.test.ts` 覆盖非法数据、重复尺码和排序；`test/unit/services/shopify/size-guide.test.ts` 覆盖分页与上游失败；`test/unit/composables/useSizeGuide.test.ts` 覆盖延迟加载、请求去重、共享缓存、过期与失败恢复；组件测试另覆盖加载／失败时隐藏旧表、空表和重试。

浏览器检查：商品页点击 Size Chart；切换三个分类、单位及测量标签；使用 Escape／关闭按钮／遮罩关闭并确认焦点返回；手机全屏与纵向滚动；跳转完整指南、分类锚点、日文路由与客服链接。

### 2026-09-16 关闭按钮定位修复

- 原因：自定义 `UModal #close` 插槽替换默认按钮后，没有应用默认的 `ui.close()` 样式，按钮以普通 flex 子项紧跟标题描述，桌面端偏到中间。
- 修复：从插槽取得 `ui`，为原按钮应用 `ui.close({ class: 'cursor-pointer' })`。保留原图标、本地化无障碍标签、DialogClose 行为与所有尺码数据逻辑。
- 新增 `scripts/size-chart-browser-check.js`，用真实页面边界验证右上角位置、点击关闭、焦点返回和 Escape 关闭。先在旧版本验证失败（1440px 宽度下距右边缘约 310px），再验证修复后通过：1440×1000 与 390×844 下均距顶部、右侧 16px。
- 重跑：先用 Playwright CLI 打开并等待英文商品页初始化，然后运行 `playwright-cli -s=<session> run-code --filename scripts/size-chart-browser-check.js`；脚本不执行加购或后台写入。
- `pnpm exec nuxi typecheck`、修复组件与脚本 ESLint、尺码相关 3 个测试文件（6 项）通过。本次浏览器验证使用开发服务 `http://localhost:3101/product/training-grip-glove`；未重新构建或部署，3100 端口的旧构建预览不包含此修复。

### 2026-09-14 验证记录

Shopify Metaobject 迁移完成后的验证：

- 定义和 15 条 Active 记录创建成功；通过构建产物 `/api/shopify/size-guide` 读回的全部行与原始数据逐项一致，HTTP 200、`Cache-Control: no-store`。
- `pnpm test --maxWorkers=2`：198 个文件、1113 项通过；尺码相关文件 ESLint 和 `git diff --check` 通过。
- `pnpm build:dev` 通过。第一次因旧预览占用原生模块文件而失败，关闭该预览后重建成功。
- Playwright CLI 在独立构建预览 3022 验证：指南页 15 行、公英制切换、Home → FAQ → What size am I?；商品弹窗的三组切换、标签往返和 Escape 焦点返回；390×844 手机全屏、女款 5 行、完整指南跳转及无横向溢出；日文页 15 行。
- 模拟首次接口 502 时弹窗显示重试且无尺码行，点击重试后从真实 Shopify 恢复；关闭再打开没有新增请求（包含失败和成功重试合计 2 次）。
- 开发服务刷新 Nuxt 生成文件后，3000 端口指南页也通过 15 行显示及英制切换复验。
- `pnpm i18n:check` 仍只有下述现有问题，未出现 sizing 新增错误。浏览器另有现有 checkout 子域 SSL 错误；尺码页面运行无 JavaScript 异常。

以下为迁移前的界面验证记录：

- `pnpm test` 首次运行：1092 项通过，5 个已有测试触发默认 5 秒超时；`pnpm test --maxWorkers=2` 复跑：194 个文件、1097 项全部通过。未修改超时配置或相关业务代码。
- 随后新增的初始标签回归测试与尺码数据测试：2 个文件、3 项通过。
- 新增／修改的尺码相关文件 ESLint 与 `git diff --check` 通过。
- `pnpm build:dev` 通过。构建保留项目依赖的 sourcemap、chunk 大小及本地 site URL 提示，无构建错误。
- 构建产物在本地 3022 端口复验：商品弹窗初始表格、手机英制／公制往返、关闭按钮和桌面遮罩关闭后的焦点返回通过。
- Playwright CLI：真实商品 `/product/aerofit-lightweight-running-gloves`，桌面三组分类及单位切换、测量标签状态保留、Escape 焦点返回通过；390×844 手机全屏、无横向溢出、关闭按钮焦点返回、完整指南跳转通过。指南页公制／英制切换与恢复、三组表格、手机布局和 `/ja/size-guide` 的日文标题与 canonical 通过。
- `pnpm i18n:check` 仍报告现有问题：英／日文 `commerce.checkoutKit.states.idle` 为空，日文 `commerce.search.resultCount` 插值数量不一致。本次 `commerce.sizing` 未产生新增错误。
