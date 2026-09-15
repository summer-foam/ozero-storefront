# Shopify 三市场 i18n 验收

实现计划：[2026-09-14 Shopify i18n 与 Markets](superpowers/plans/2026-09-14-shopify-i18n-markets.md)。配置与回退：[i18n](i18n.md)。本次实现未部署，没有执行真实支付、发信或更改生产商品目录。

## 自动化范围

- 固定上下文组合、显式非法/null 输入、URL 前缀与筛选清理、country/language 缓存隔离。
- 三语 key、非空文案、复数占位符、韩语日期/数字格式；账户认证安全返回路径、联系表单与邮件语言。
- Shopify 内容查询变量、同国家源语言规格基线、variant GID 对应、保留未识别 HTML、内外链识别。
- Cart 语言与买家国家、USD 费用证据、结构化 warnings/userErrors、同步后操作失败时警告保留、同 cart 写入与 checkout 锁。
- 购物车同步中暂停写入、错误国家拒绝、过期 cart 只读确认后恢复、跨标签页 revision、结账准备期间失效拒绝跳转。
- 市场开关、真实市场产品 sitemap、PDP 替代链接过滤及私密页面索引边界。

执行命令：`pnpm i18n:check`、`pnpm test --maxWorkers=2`、`pnpm typecheck`、`pnpm build:dev`。

## 只读 Shopify 实测

2026-09-14 09:02 UTC，运行 `node --env-file=.env.development scripts/shopify-markets-check.mjs`：

| 请求 | 实际 country | 实际 language | 返回 currency | 语言可用 | 结果 |
| --- | --- | --- | --- | --- | --- |
| US / EN | US | EN | USD | 是 | 通过 |
| KR / KO | KR | KO | USD | 是 | 通过 |
| JP / JA | JP | JA | USD | 是 | 通过 |

该结果说明上下文可用，不代表商品已经翻译或结账通过。修改的 Cart GraphQL 已针对实际 2026-07 schema 校验；CMS/catalog 和 readiness 查询亦已校验。`totalTaxAmount` 与 `ProductOption.values` 的现有弃用警告不影响本次版本的有效性。

## 正式开放前人工验收

| 场景 | US | KR | JP | 通过标准 |
| --- | --- | --- | --- | --- |
| 核心商品与集合译文 | 待内容审核 | 待母语审核 | 待母语审核 | 标题、描述、选项、SEO、帮助/政策与按钮无错误回退；Admin 缺失/过期译文已复核 |
| 真实目录差异 | 待运营样本 | 待运营样本 | 待运营样本 | 使用已批准测试商品；列表、搜索、直达 PDP、收藏、历史与购物车符合市场目录及 Headless 发布 |
| 访客和登录结账 | 待真实验收 | 待真实验收 | 待真实验收 | 正确国家/语言、USD、当前账户、最新 checkout URL |
| 配送地址与运费 | 待真实验收 | 待真实验收 | 待真实验收 | 使用可配送地址，运费/税费与后台规则一致；不能以市场 active 替代验证 |
| Checkout 内改收货国 | 待真实验收 | 待真实验收 | 待真实验收 | 商品范围、费用和 USD 重新计算；返回店面后购物车重新确认 |
| 完成/取消/失败返回 | 待真实验收 | 待真实验收 | 待真实验收 | 保持预期语言，旧弹窗不能继续使用失效 checkout；不得重复订单 |
| 移动端韩日排版 | 待人工验收 | 待母语审核 | 待母语审核 | 菜单、规格、错误提示、账户与长文不截断关键操作 |

前端三个入口不等于仅配送三个国家。原配送区域包含更多国家，本次没有收窄；如需限制配送，必须依据业务范围配置并重跑地址验收。测试不应临时在生产目录添加可见商品或开启支付测试模式影响真实顾客。

## 故障处理

- 国家不一致或 HTTP 409：重新确认购物车；不从 localStorage 恢复“已同步”标记。
- 同步失败：保留当前条目，展示可重试错误及调整警告；不声称远端已回滚。
- 非 USD：保留真实金额及币种，阻止 checkout，复核 Markets 与目录定价。
- 商品接口故障：502/503；商品不存在或该市场不可见：404。不得互相替代。
- 上线回退：设置目标市场 listed/checkoutEnabled/indexable=false，保留路由，重新构建部署；不自动撤销 Shopify Markets 或删除购物车。

## 最终本地验证记录

2026-09-14，在当前已有未提交改动的工作区执行：

| 验证 | 结果 |
| --- | --- |
| `pnpm i18n:check` | 通过 |
| `pnpm test --maxWorkers=2` | 232 个文件、1341 个测试通过；包含初始购物车恢复、快速 KR → JP → US、跨标签页及等待结账时失效 |
| 最后追加的响应保护回归 | `storefront-response.test.ts` 的 13 个测试通过；先验证失败再实现，覆盖 HTML/Markdown 预览索引与私密缓存规则 |
| `pnpm typecheck` | 通过 |
| `pnpm build:dev` | 通过；保留依赖 exports 弃用提示，未出现构建错误 |
| Storefront GraphQL / Markets | schema 校验通过；三组合的实际国家、语言与 USD 通过只读验证 |
| 最终构建 HTTP 复验 | 19 项全部通过：14 项三语页面/错误状态检查，加 5 项 Markdown 索引与私密缓存检查 |

HTTP 检查使用本地构建产物与实际 Shopify 数据，测试商品 handle 为 `aerofit-lightweight-running-gloves`。检查覆盖三语首页、全部商品列表、商品详情、购物车、非法 KR/JA 请求和不存在的商品；同时传入韩语 Accept-Language 与旧 `i18n_redirected=ko` Cookie，根路径仍保持英文且不重定向。

初次 HTTP 检查发现预览页面的 HTML noindex 正确，但 robots 模块覆盖了手写响应头。已为 route rules 增加一致的 robots 声明，并删除会覆盖统一私密规则的重复条目。最终检查用脚本 `node scripts/shopify-i18n-http-check.mjs http://127.0.0.1:3026 aerofit-lightweight-running-gloves` 验证，不能只查看 HTML 标签。

补查发现 nuxt-ai-ready 的 `.md` 输出独立设置了公开缓存，且根级 `/ko.md`、`/ja.md` 未继承预览路由的 noindex。新增 Nitro `beforeResponse` 策略，使 HTML 与 Markdown 使用相同的私密缓存/索引边界；HTTP 脚本追加 5 个 Markdown 检查。最终全量单元测试记录在此追加修复之前，修复后运行了对应 13 项回归、类型检查、构建及 HTTP 验收。

本地 `.env.development` 的 canonical origin 为 `http://localhost:3000`；检查确认各路径前缀正确。生产构建必须使用生产站点 URL。开发服务器冷编译期间曾有请求超时，最终 HTTP 验收使用构建产物，未将超时结果记为通过。

以上结果不替代人工译文、视觉布局、真实地址、支付与生产发布验收。当前锁只覆盖单个 Node 进程，扩容前需共享协调。

## 2026-09-15 国家开放更新

用户已批准美国、日本、韩国全部开放选择和结账；配置已同步启用 listed 和 checkoutEnabled，韩日 indexable 仍为 false。三市场 Shopify 上下文与 USD 于 14:16 UTC 再次验证通过。确认弹窗、购物车恢复和本次实际验证结果见 [国家切换记录](country-switcher.md)。上文 2026-09-14 验收表保留为历史记录。
