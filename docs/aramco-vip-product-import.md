# VVIP 正式商品导入（2026-09-24）

## 来源与范围

仅导入 `product-upload/VVIP活动产品.xlsx` 的 Sheet1（第 2–5 行），以及同目录 `VVIP活动产品图片` 中的两张 JPG；其他工作簿和图库未导入。原始工作簿未修改。

## Shopify 商品

- Product ID: `8839110295687`
- Handle: `ozero-td-005-private-golf-glove`
- 标题：OZERO Professional Microfiber Golf Gloves for Men and Women, Anti-Slip Breathable Summer Golf Gloves
- 款号：TD-005；黑色；材质 Microfiber；右手球员使用、左手佩戴。
- 重量：108 g，写入每个变体的物流重量；表格尺寸 10.4 × 5 × 0.7 in 写入描述（表格未说明是否包装尺寸，未推断）。
- 状态：UNLISTED；发布到 Ozero Headless。
- 库存地点：商店地点，`87947214983`；开启库存跟踪，售罄禁止继续销售。初始库存由用户指定各 40 件，ERP 尚未连接。

| 尺码 | SKU | 变体 ID | USD 单价 | 初始可用库存 |
| --- | --- | --- | --- | --- |
| 22 | TD-005-B-22 | 45929691676807 | 15.99 | 40 |
| 23 | TD-005-B-23 | 45929691709575 | 15.99 | 40 |
| 24 | TD-005-B-24 | 45929691742343 | 15.99 | 40 |
| 25 | TD-005-B-25 | 45929691775111 | 15.99 | 40 |

## 文案与图片整理

保留原始标题，描述整理为五点卖点及规格。原描述的 six men's sizes 与四个 SKU 冲突，改为 22–25；white styling 与黑色图片冲突，改为 black。Intertek 摩擦系数 0.62/0.52 保留其陶瓷砖测试条件，不改写为球杆测试。活动页原 Cabretta Leather Black 改为 Microfiber，移除韩英测试价格与 S/M/L 测试尺码提示。

两张原图使用 Shopify staged upload 上传，产品最终仅有两张 READY 图片：
- 手背：MediaImage 37975486595207
- 手掌：MediaImage 37975486627975

公开网站源图拉取曾失败，失败媒体已从产品图片列表替换掉；未触碰其他产品图片。上传流程参考 [Shopify stagedUploadsCreate](https://shopify.dev/docs/api/admin-graphql/2026-07/mutations/stagedUploadsCreate)。

## 前端与检索

`config/vip-campaign.ts` 默认指向正式 handle。邀请页及购买页维持 noindex；普通产品详情 URL 的韩英日路径及旧测试商品 URL 同样禁止索引，并从 sitemap 排除。无购买入口权限限制。

旧测试商品 `8834699952263` 暂保留，避免未部署的线上页面断货或无法读取；本次提交将前端默认商品切换为正式商品，部署成功后在线活动页生效。若部署环境设置了 `NUXT_PUBLIC_VIP_PRODUCT_HANDLE`，需要同步为正式 handle。

## 渠道限制

Shopify 自动将新商品加入 Microsoft Copilot 渠道。尝试 `publishableUnpublish` 被连接器安全策略拒绝：防止误下架商品。未绕过该限制；商品仍为 UNLISTED。若仅保留 Ozero Headless，请在 Shopify 后台该商品的发布渠道中移除 Microsoft Copilot。

## 验证

- Shopify 回读：4 个变体，各 USD 15.99、可用库存 40、跟踪开启、重量 108 g。
- Shopify 图片：两张 READY，无图片错误。
- 隐私回归：16 项通过；ESLint、Nuxt typecheck 与 build:dev 通过。
- 本地购买页回读：正式 handle 与 15.99，测试提示已移除，X-Robots-Tag 包含 noindex。

- 已构建页面 Playwright CLI：韩英均显示 22/23/24/25、15.99 和 noindex，四个尺码均可选择；尺码 22 加入购物袋成功，购物袋显示 Black / 22，单价与小计均为 $15.99。未结账或创建订单。
