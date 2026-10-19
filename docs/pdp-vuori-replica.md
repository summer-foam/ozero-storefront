# Vuori-inspired OZERO 商品详情页

## 范围与入口

2026-09-16，依据用户指定的 [Knox Boardshort 参考页](https://vuoriclothing.com/products/knox-boardshort-smoke-bloomblur)，使用 Playwright CLI 探索桌面及手机页面后接入现有 `/product/[slug]`。采用参考页的版式与交互，保留 OZERO 品牌、MiSans 字体和 Shopify 的实际商品内容。没有复制 Vuori 标识、商品图片或收费品牌资产。

- 正常页面：`/product/merino-liner-gloves`（两张商品图）或 `/product/training-grip-glove`（单图适配）。
- 摄影演示：在任意 PDP 加上 `?pdpPreview=coastal`。附加的摄影区有预览说明与摄影师链接，不替换真实商品图库，不改变 SKU、价格、库存、购物车图片或 SEO。
- `variant` 查询参数沿用 Shopify ProductVariant GID；支持刷新恢复、外部移除、颜色导致尺码失效及市场切换。其他查询参数与 hash 保留。

## 页面与交互

| 模块 | 行为 |
| --- | --- |
| 桌面图库 | 2026-09-29 恢复为最大 660px、22:27 的单张主图轮播；箭头切换，主图下方显示缩略图。点击主图进入深色全屏灯箱。 |
| 手机图库 | 顶部商品摘要、带页面边距的轮播与圆点；可触摸滑动，点击主图进入深色全屏灯箱。 |
| 购买区 | 轻量标题和价格、36px 色块、44px 尺码/购买按钮、数量、收藏、独立展开的说明和结构化详情。只显示实际存在的内容。 |
| 吸附购买 | 手机：主购买按钮不在视口时显示底部操作；桌面：主按钮滚出顶部后显示商品摘要和操作。共用同一购买状态。未选尺码点击会滚动并聚焦尺码选项，不发送加购请求。 |
| 规格 | 图片来自 adapter 映射的变体/颜色图片。换色仅清除不存在的尺码组合；存在但售罄的组合仍可进入原到货提醒逻辑。 |
| 推荐 | 横向滚动，桌面约 4.5 张、手机约 1.35 张；需要时加载真实选项，选完规格快加购。至多 10 个 Shopify 推荐槽位，按市场和商品变化失效，防止迟到响应和重复提交。保留列表曝光/选择统计。 |
| 评价 | 真实 Judge.me 总评分、星级分布、结果列表、搜索、评分排序和星级过滤；手机左侧可访问筛选抽屉。草稿点击 Apply 才提交；错误时可重试或清空筛选。 |

没有实现 Find My Size、AI 问答、AI 摘要、无数据支持的身高/体型/购买尺码过滤。尺码向导继续使用原 `SizeChart` / `SizeGuide`。没有增加 Vuori 的加购确认弹窗、分期付款或免运费承诺。

2026-09-16 按用户要求恢复原颜色选项实现：`ColorSelector` 使用 36px 纯色圆点、18px 单行间距、5px 偏移选中外框及缺货遮罩／划线。撤销 PDP 专用 12px 间距、换行和商品缩略图分支；无色值时仍显示原灰色色块。仅恢复颜色选择器及其调用参数，不回退图库换色联动、尺码、加购、推荐或 Size Chart 关闭按钮修复。购买面板回归用例覆盖灰色色块、不展示商品缩略图，以及缺货颜色仍可选择并更新选中状态。

2026-09-29 按现有商品图的尺寸恢复提交 `9148557` 前的图库与容器比例；保留颜色/变体选图、购买、吸附条、推荐和评价功能。下方 2026-09-16 的截图与验证记录是当时双列版本的历史记录，图库现状以 [商品图册轮播](product-gallery-carousel.md) 为准。

## 颜色显示规则

2026-10-19 修复商品颜色选项全部显示默认灰色的问题。线上商品接口的颜色包含 Black、Yellow、Gray、黑色、浅紫色等名称，但 Shopify adapter 原先没有输出 `ProductColor.swatch`。

- 商品详情查询（包括购物车修改规格时按商品 ID 查询）读取 `options.optionValues.swatch.color`，优先使用 Shopify 配置的色值。商品列表不增加该查询字段。
- 未配置 Shopify 色值时，`services/adapters/product-color.ts` 按原始颜色名称提供常用中英文颜色映射；英文忽略大小写、首尾空白，并兼容空格、短横线和下划线。
- 映射使用基准商品的颜色名称，因此日文、韩文翻译不会改变色值或颜色 ID。商品图片及变体对应关系仍由原有逻辑处理。
- 未识别的颜色名称保留现有 `#E2E2E2` 兜底。名称映射是近似显示；需要精确品牌色时在 Shopify 配置该选项的色值。透明选项使用透明背景。
- 保留 36px 纯色圆点、选中外框及售罄划线，不把商品图片作为颜色圆点。

回归检查覆盖 Shopify 色值优先、空色值回退、中英文名称、多语言颜色身份，以及购买面板实际渲染黑／黄／灰色和点击后的选中状态。命令：`pnpm test test/unit/services/shopify/product-adapter.test.ts test/unit/services/shopify/catalog.test.ts test/unit/services/shopify/markets-content.test.ts test/unit/services/shopify/product-content.test.ts test/unit/server/shopify-catalog.test.ts test/unit/components/cart/CartVariantEditor.test.ts test/unit/components/product/ProductPurchasePanel.test.ts`。

本次相关 7 个测试文件、40 项测试通过，类型检查和改动范围 ESLint 通过。本地开发服务读取真实 Shopify 数据，27 款商品的 71 个颜色选项（32 个不同名称）均有色值；真实商品“浅紫色”返回 Shopify 配置的 `#b8989a`，优先于名称兜底。浏览器确认针织帽多色圆点显示不同颜色，桌面及 390px 手机宽度无横向溢出，点击黑色后选中状态正确更新，日文路由颜色显示一致。

## 保留的业务边界

- 加购仍走 `useProductPurchase → cartStore.addItem`，成功打开原购物袋抽屉；失败、市场锁定、重复提交、库存限制和会员到货提醒保持原逻辑。
- 推荐快加购也复用购买控制器，不在展示组件中请求商品 API。
- Shopify 原始字段只在适配层转换；页面/组件读取稳定类型。新增 `ProductVariant.image` 是可选字段。
- 收藏、会员浏览记录、商品与列表分析、SEO、市场、结账业务未替换。没有 Shopify Admin 写操作，没有提交订单或付款。
- 评价总体计数和过滤结果计数独立，过滤不会改变商品整体平均评分。
- Judge.me 默认顺序使用原始分页接口，UI 标为“Default order”；不宣称未经文档保证的全站时间排序。搜索、星级筛选、高分/低分排序需要完整集合，按每页 100 条读取，上限 1,000 条；超限或不完整集合显示可恢复错误，不伪装成全量结果。详情见 [评价实现](pdp-reviews-implementation.md)。

## 免费摄影素材

演示素材配置在 `config/pdp-preview.ts`，来源页标记为免费 [Unsplash License](https://unsplash.com/license)，核验日期 2026-09-16。未使用 Unsplash+ 素材。

| 摄影师 | 来源 | 使用位置 |
| --- | --- | --- |
| Negley Stockman | [Surfer enjoys a wave on the ocean](https://unsplash.com/photos/surfer-enjoys-a-wave-on-the-ocean-a1sDbL0d2ek) | 明确标注的摄影预览区 |
| Stephen Coetsee | [Surfer riding a wave](https://unsplash.com/photos/a-person-riding-a-surfboard-on-a-wave-in-the-ocean-uf0r7D3RbIM) | 明确标注的摄影预览区 |

素材从 `images.unsplash.com` 经现有 Nuxt Image 管道加载；生产商品图库仍来自 Shopify。摄影来源与作者在预览区可见。

## 验证记录

- `pnpm test --maxWorkers=2`：248 个文件、1475 项测试通过。
- `pnpm i18n:check`：英文、日文、韩文目录完整一致。
- 交付范围 ESLint：0 errors，6 warnings（可选 prop 默认值，以及已在适配层消毒的 HTML 渲染提示）。
- 独立代码审查：已修复评价总数/平均分串用、筛选草稿丢失、错误不可退出、URL 内部更新回退颜色、市场切换清除变体链接；复核无剩余 Important/Critical 问题。
- Playwright CLI：1440×1000 桌面和 390×844 手机；已验证真实商品的原位放大、Escape、原生触控横滑及进度、白底全屏、原尺码向导、无横向溢出、URL 刷新回显、未选尺码聚焦、跨商品推荐更新和原购物袋加购/移除。
- `pnpm exec nuxi typecheck`、`pnpm build:dev`：最终源码通过，构建含本地站点 URL、上游 sourcemap/依赖弃用和较大 chunk 的非阻断警告。
- 最终构建浏览器：推荐商品 Navy / L、$54 快加购进入原购物袋，移除后为空；双列商品图 478×598px、4px 间距；桌面吸附条位于 header 下方（top 57px）；两张 Unsplash 预览图实际加载成功且署名可见。
- 因当前示例商品无真实评价，有评价时的手机筛选另用明确命名为 `Browser QA fixture` 的临时 Playwright 响应验证：输入 `warm` 后选择 5 星仍保留草稿、Apply 后值保留、Escape 关闭并恢复 Filters 按钮焦点。未写入 Shopify/Judge.me，验收后删除拦截并恢复真实空评价页面。

本地预览启动方式：`$env:NITRO_PORT='3100'; node --env-file=.env.development .output/server/index.mjs`（PowerShell）。验收时入口为 `http://localhost:3100/product/merino-liner-gloves`。截图保存在本机临时目录的 `ozero-pdp-*.png`；包含桌面图库、手机横滑/全屏、摄影预览和明确标记的评价 QA 截图。

验收中的本地环境说明：修改语言目录触发开发热重载时可能短暂显示消息键，刷新后正常；最终验收使用构建预览。Windows 运行中的预览会锁住 `.output` 原生模块，因此必须先停止预览再重建。未修改现有 Shopify 隐私配置；控制台仍提示该配置尚未完成。

本次无提交、无部署，保留工作区既有及并行产生的无关文件改动。
