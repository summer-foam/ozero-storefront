# OZERO Journal 编写与素材指南

面向低频运营：每篇解决一个真实问题，写清楚、配好图、检查后再发布。
视觉参考 Bellroy 的简洁编辑感：自然图片、清楚标题、短段落和留白，沿用 OZERO 品牌。
本文的字数、尺寸、频率和图片体积均为编辑建议；标注“系统限制”的项目必须遵守。

## 1. 先确定一个值得回答的问题

- 优先复用客服常见问题、尺码咨询、产品说明、真实使用反馈和已有摄影素材。
- 每篇只服务一个主要意图，例如“如何测量手围”，不要同时覆盖全部产品知识。
- 可先准备三篇常青内容：选尺码、日常护理、一个具体使用场景。
- 建议每月新增或更新一篇；忙时每季度维护一次也可以，不是发布硬指标。
- 有新问题或可靠素材再写，不为凑频率重复文章。
- 护理步骤、材质性能和适用场景必须有产品资料依据；不同款式不要套用同一结论。
- 避免未经证实的保暖温度、防护等级、耐久承诺，以及虚构用户评价。

选题示例：

| 栏目 | 低成本选题 | 可复用素材 |
| --- | --- | --- |
| Buying Guides | How to choose your glove size | 尺码表、测量照片、客服问题 |
| Care | How to care for your everyday gloves | 对应款式洗护标签、护理步骤照片 |
| Stories | What to pack for a cool morning walk | 自有场景照片、真实使用记录 |

## 2. 英文写作与 SEO 建议

V1 正文使用英文；日、韩文界面提供英文阅读入口，不自动生成译文。
用平实、具体的英文，先给答案，再解释选择依据；少用宣传口号和连续感叹号。

| 项目 | 推荐范围或写法 | 用途 |
| --- | --- | --- |
| 正文 | 常规 600–1,000 个英文单词；短答疑 350–600 词 | 以解决问题为准，不必补字数 |
| 标题 | 约 6–12 个英文单词，尽量在 60 个字符内 | 明确读者能获得什么 |
| 摘要 | 约 25–45 个英文单词，1–2 句 | 在详情标题下概括答案与适用对象 |
| SEO title | 约 45–60 个字符，含空格 | 核心主题靠前，品牌按需添加 |
| SEO description | 约 140–160 个字符，含空格 | 自然说明内容价值，不堆关键词 |
| 段落 | 通常 2–4 句 | 便于手机阅读 |

以上不是系统硬限制，也不保证搜索结果完整展示；搜索引擎可能截断或改写摘要。
列表卡片当前以封面、标题、分类和日期为主，不展示文章摘要。
标题已经是页面 H1，正文从 H2 开始，不要重复放一遍文章标题。
slug 建议用简短英文小写及连字符，例如 `how-to-choose-your-glove-size`。
发布后尽量保持 slug 稳定；更改前请开发处理本站旧地址跳转，不能假定 Shopify 跳转会覆盖 Nuxt。

## 3. 可复制的文章 brief

每篇先填下面这一份，确认资料够用后再写正文。

```text
Working title:
Reader / situation:
One question this article answers:
Main answer in one sentence:
Category tag: category:buying-guides / category:care / category:stories（选一）
Proposed slug:
Source material / product facts to verify:
H2 outline:
Cover image / rights record:
Body images needed, if any:
Related public products, in display order (optional, 1–3):
Internal links:
Excerpt:
SEO title:
SEO description:
Writer / reviewer:
Draft location / planned publication date:
```

## 4. 可复制的英文结构模板

将标题、摘要和 SEO 分别填入 Shopify 对应字段。下面正文提纲使用 Markdown 表示层级，
粘贴到富文本编辑器后要实际设置 Heading 2 / Heading 3，不要保留 `##` 字符当标题。
替换所有方括号内容；只保留确实有信息可写的小节。

```markdown
[Opening: answer the reader's question in two or three sentences.]

## Start with [the key decision]
[Explain what matters, who this advice applies to, and why.]

## How to [complete the task]
1. [A specific first action.]
2. [The next action and what to look for.]
3. [How to check the result.]

### If [a common exception applies]
[Explain the exception using verified product information.]

## What to check before you choose
[A short checklist or comparison based on real specifications.]

## Your next step
[Give one useful action, with a relevant product or article link if needed.]
```

H2 和 H3 会自动生成目录及跳转锚点；H4 可以显示，但不进入目录。
不要手写重复目录，不要用加粗段落代替真正的标题层级。
正文可用短列表、引用和简单表格；手机上优先选择短列表，避免宽表格。
正文需要有意义的文字，只有图片或空白的文章不会作为有效内容展示。

## 5. Shopify 填写位置与栏目

进入 Shopify 的 Content → Blog posts，在 `OZERO Journal`（handle：`journal`）下编辑。
如果后台菜单名称不同，以 Blog posts 和对应 Blog 容器为准，不另建同名容器。

| Shopify 内容 | 本站对应位置或行为 |
| --- | --- |
| Blog：`journal` | 本站 Journal 数据来源；其他容器不自动纳入 |
| Title | 列表标题、详情 H1；SEO title 未填写时也回退到这里 |
| URL handle | 本站 `/blog/{slug}` 的 slug |
| Content / 正文 | 清洗后显示的正文、自动目录和估算阅读时间 |
| Excerpt / 摘要 | 详情标题下的引言；未填时取正文文本前 180 个字符作为回退 |
| Featured image / 封面及 alt | 列表和详情封面；详情 alt 未填时回退到文章标题 |
| Author | 详情作者；缺省显示 OZERO |
| 发布日期与可见性 | 发布时间显示及文章可见性；未来发布时间的文章被过滤 |
| Tags | 按下表识别主栏目，不是任意标签都能生成分类 |
| Search engine listing | SEO title、description；description 未填时回退到摘要 |
| `custom.related_products` | 文末与本篇有关的商品，可不填 |

精确复制一个主栏目标签，保留小写、冒号及连字符：

| 标签 | 显示栏目 | 适用内容 |
| --- | --- | --- |
| `category:buying-guides` | Buying Guides | 尺码、选购、产品差异 |
| `category:care` | Care | 清洁、保养、存放 |
| `category:stories` | Stories | 品牌、人物、真实场景 |

缺少可识别标签时默认 Stories。误加多个时按 Buying Guides → Care → Stories 的顺序取第一个，
与标签输入顺序无关；运营应只留一个主栏目标签，避免筛选结果不符合预期。

## 6. 图片与素材准备

- 优先使用真实产品、手部细节、实际使用场景；背景干净、自然光、色调一致。
- 不在封面堆叠大字、促销贴纸或多张小图；文字信息交给页面标题。
- 使用自有或明确获授权的图片，记录来源、授权范围和人物肖像许可。
- 不直接复制 Bellroy 或其他品牌的照片；参考其简洁排版即可。
- 封面建议 **3:2、1800 × 1200 px**；列表按 3:2 裁切，详情按 16:9 裁切。
- 主体放在中央安全区域，四周留空间，检查两种比例下手套和关键细节是否完整。
- 正文图片建议宽 **1440–1600 px**，高度按内容决定；不要把小图硬放大。
- 照片推荐 JPG 或 WebP；封面争取 200–400 KB、正文单张争取 150–300 KB。
- 文件体积是优化目标，不是当前系统硬限制；优先保证材质、针脚和操作细节清楚。
- 没有强制图片数量：一张好封面即可开始，需要解释步骤时再加正文图。
- 无封面时页面不生成空图片框；发布前仍建议补足合适封面。
- 文件名用英文小写和连字符，例如 `glove-sizing-hand-measurement-01.jpg`。
- 为有信息的图片写具体英文 alt，例如 `Measuring palm circumference with a tape measure`。
- alt 描述实际画面，不堆关键词；正文图也要单独填写，不能依赖封面 alt。

上传步骤：先在 Shopify Files 上传素材，再使用该文件的完整 HTTPS 地址插入正文。
**系统限制：封面、正文和关联商品图只接受 `https://cdn.shopify.com/...` 图片地址。**
其他域名、外部图床、相对图片地址和 base64 图片不支持；不合规图片可能直接不显示。
交稿时记录实际 CDN 地址，核对图片能打开，且与素材清单中的图片一一对应。

## 7. 正文链接与关联商品

正文内部链接直接使用本站路径，并替换成真实 slug：

- 商品：`/product/{slug}`，例如把 `{slug}` 替换为后台确认的商品 handle。
- 文章使用 `/blog/{slug}`，例如 `/blog/how-to-choose-your-glove-size`。
- Journal 列表：`/blog`；链接文字说明目的，避免全部写成 “click here”。

配置范围内的 Shopify 原生商品、文章链接可被转换，但编辑时优先直接写本站路径。
外部参考资料可用正常 HTTPS 超链接；外部链接可保留不代表外部图片受支持。
未发布文章的链接应在目标可见后再对外使用，逐一点击检查最终落点。

文末商品使用 Article 的 `custom.related_products` 商品引用列表，建议选 **1–3 件**。
按希望展示的顺序排列；详情页只显示过滤后有效引用的前三件，并自动展示当前 USD 售价（多规格存在差价时显示 `From $xx.xx`，缺有效价格时隐藏价格行），不会自动补充全局推荐。
底层最多保留四件引用不代表页面显示四件，运营按三件准备即可。
字段需为商品引用“列表”且允许 Storefront 读取；单商品引用字段不兼容，缺字段请联系开发。
不选择 VIP 私有商品；系统也会排除已配置的私有商品 handle，失效或不可读引用可能被省略。
不填写或关联读取失败时，正文仍可显示，文末商品区可不出现。
文末“相关文章”优先来自同栏目其他文章，同栏目不足 3 篇时自动按最新发布时间用其他栏目文章补齐（去重且排除当前篇），与手选关联商品是两回事。日常后台操作步骤见 [OZERO Journal 运营操作手册](blog-operations-guide.md)。

## 8. 草稿、审核与发布检查

截至 2026-12-03，正式 Blog 开关已开启。Shopify `journal` 首批已发布 3 篇英文文章，均有封面和关联商品。

- **How to Choose Your Glove Size**（`how-to-choose-your-glove-size`）
- **How to Care for Your OZERO Gloves by Material**（`how-to-care-for-your-gloves`）
- **Getting Ready for a Cold Morning: Gloves and Layers**（`getting-ready-for-a-cold-morning`）

运营在 Shopify 文章的搜索引擎列表中维护 SEO 标题和描述。Admin API 2026-07 实测可通过 `articleCreate` 或 `articleUpdate` 的 `article.metafields` 写入命名空间 `global` 下的 `title_tag` 和 `description_tag`，两项类型均为 `single_line_text_field`。首批文章的 SEO 字段已通过 Admin 查询和 Storefront 返回值核对。

V1 没有 Nuxt 草稿预览。Shopify 主题预览只辅助检查内容，不代表本站排版。
开发预览仅开放开发环境路由，不会把草稿变成可读文章，也不能绕过真实凭据。

发布前逐项确认：

- [ ] brief 的核心问题已回答，事实及洗护建议有依据，英文已校对。
- [ ] 属于 `journal`，标题、摘要、作者、唯一栏目标签及 SEO 已填写。
- [ ] H2/H3 层级清晰；封面裁切、正文图片、alt、版权记录齐全。
- [ ] 商品及文章链接真实有效，关联商品为公开商品且顺序正确。
- [ ] 正文不依赖 iframe、video、script、style、自定义样式或事件代码；这些内容不受支持。
- [ ] **正文 HTML 不超过 1 MiB（1,048,576 UTF-8 字节）**；包含标签，不等同于图片文件总大小。
- [ ] 没有 base64 或外部图片；超出正文限制会报读取异常，不能靠发布重试解决。
- [ ] 审核人确认内容与素材；发布日期和时区正确，未来日期不是即时发布。
- [ ] 正式开关与真实凭据由开发确认；按约定发布后核验本站，而非仅看 Shopify 状态。

本站开放且文章发布后，检查手机和桌面的列表、详情、目录跳转、图片及商品链接。
同时核对首页文章入口、SEO/canonical 和 sitemap，记录检查日期、地址和异常。
真实 Shopify 验收覆盖正文、图片、关联商品，以及草稿、未来定时、发布、撤稿和恢复。详细时间与结果见 [Blog V1 方案](blog-v1-plan.md)。

## 9. 撤稿与每篇交付目录

需要撤稿时，在 Shopify 隐藏文章，并检查详情、列表、首页与 sitemap 是否移除。
内容接口和文章 HTML 使用 `no-store`，下一次请求重新读取 Storefront。已打开的页面需重新加载，Shopify 同步也可能延迟。聚合 Sitemap 的缓存时长为 600 秒，搜索引擎更新取决于后续抓取。见 [Blog 发布与撤稿](blog-visibility.md)。
如发现残留，记录 URL、操作时间和页面表现交给开发；保留原稿与素材，不急于删除归档。

每篇按 slug 建一个交付目录，文件形式可按团队工具调整：

```text
how-to-choose-your-glove-size/
  brief.md              # 选题、依据、撰稿人及审核人
  article-en.md         # 最终英文正文，标明 H2/H3
  metadata.md           # 标题、摘要、slug、分类、作者、SEO、发布时间
  assets/               # 封面和正文图片，保留可编辑原件或其存放链接
  image-register.csv    # 文件名、用途、CDN 地址、alt、来源和授权记录
  links-and-products.md # 正文链接及关联商品顺序；不用关联商品时注明
  review.md             # 审核结论、待办、发布后检查及撤稿记录
```

实现依据：[Blog V1 方案](./blog-v1-plan.md)、Shopify Blog adapter、BlogCard 与文章详情页。
