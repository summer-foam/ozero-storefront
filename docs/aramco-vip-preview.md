# Aramco Korea Championship 贵宾活动页 HTML 示例

## 2026-11-04 活动页中文翻译

Nuxt 活动邀请页和独立购买页的专属文案改为简体中文，包括开场标题、邀请正文、商品说明、购买按钮、加载与错误提示、图片替代文本、无障碍提示及页面元信息。保留 OZERO、Aramco、Shenzhen 等专名，活动容器语言标记为 `zh-CN`。访问路径和商品购买逻辑沿用现有实现；复用的全站尺码表、购物袋弹窗及结账语言仍遵循站点配置。下方英语或韩英双语说明为历史记录，静态 HTML 示例未同步翻译。

## 预览

直接在浏览器打开 [HTML 示例](previews/aramco-vip/index.html)，保留旁边的 `assets` 文件夹即可。页面不依赖 Nuxt、外部 CDN、在线字体或第三方 JavaScript。

也可在仓库根目录运行：

```powershell
python -m http.server 8765 --bind 127.0.0.1 --directory docs/previews/aramco-vip
```

访问 <http://127.0.0.1:8765/>。这是本机预览服务，不是公开发布地址。

## 设计与交互

- 暖象牙白底色、深松绿文字与按钮、浅鼠尾草绿商品背景；邀请函式排版。
- 页面依次展示专属邀请、购买资格说明、商品正反面、细节近景和收尾入口。
- 用户提供的三张黑色手套图片复制在 `assets` 中；原始下载文件保持不变。OZERO 标识复制自项目现有品牌素材。未添加未经提供的赛事联名标识。
- 首次访问读取浏览器首选语言（`navigator.languages[0]`，回退到 `navigator.language`）：`ko`、`ko-KR` 等韩语显示韩文，其余显示英文。
- 右上角支持 한국어 / EN 切换；手动选择保存为 `localStorage['ozero-vip-preview-language']`，后续访问优先使用。存储不可用时仍能正常选择和切换语言。
- 正反面切换更新图片、替代文本和按钮状态；商品入口打开预览弹窗。弹窗使用原生 `dialog`，支持关闭按钮、Escape 和点击遮罩关闭。
- 手机端主入口滚出屏幕后显示底部商品入口；适配减少动态效果的系统偏好。

## 示例边界

这是用于确认视觉的独立 HTML 原型，放在 `docs` 下，不注册商城路由，不修改购物车、结账、搜索或商品接口。原型使用标准 HTML `img`；正式迁入 Nuxt 时应按项目约定改用 `NuxtImg`。

页面中的邀请和购买资格文案属于设计展示，不代表服务端已验证贵宾身份。购买按钮只打开明确标注为设计样例的商品弹窗；没有真实价格、尺码、库存、下单或资格校验。

`noindex, nofollow` 仅用于提示爬虫，不构成访问控制。商品搜索隐藏、二维码资格校验、服务端购买限制和正式商品跳转留待后续确认与接入。

## 赛事信息

当前设计按 **2026 年 10 月 8–11 日**、**New Korea Country Club / 뉴코리아 컨트리클럽**、**Aramco Korea Championship / 아람코 코리아 챔피언십** 展示。日期表示比赛日期，不表示购买活动的有效期。

参考：[赛事官方页](https://pifglobalseries.com/en-us/aramco-korea-championship/)、[2026 年 9 月 8 日官方公告](https://pifglobalseries.com/en-us/latest-news/aramco-korea-championship-launch-announcement/)、[韩文名称与高阳市举办地报道](https://www.edaily.co.kr/News/Read?newsId=05287366642363096)。

## 验证记录

2026-09-20 在 Chrome 中检查：

- 本地文件和 HTTP 方式均可打开，商品图与品牌标识加载成功。
- 韩语系统默认韩文；中文首选语言（即使次选语言含韩语）默认英文。
- 手动切换后刷新，保存的语言选择优先于系统语言。
- 韩文、英文在 320 / 390 / 768 / 1440 像素视口下无横向溢出。
- 正反面切换、弹窗图同步、打开关闭、初始焦点与关闭后的焦点返回正常。
- 浏览器控制台无 error / warn。

本次仅添加 HTML 视觉原型与文档；浏览器检查直接验证原型，未运行与其无关的商城单元测试或 Nuxt 构建。

## 第二版：私人邀请函（2026-09-22）

[打开第二版](previews/aramco-vip/v2.html) · [桌面封面](previews/aramco-vip/v2-cover-desktop.png) · [桌面邀请页](previews/aramco-vip/v2-invitation-desktop.png) · [手机邀请页](previews/aramco-vip/v2-invitation-mobile.png)

本地服务启动后，第二版地址为 <http://127.0.0.1:8765/v2.html>。第一版 `index.html` 保留，方便对比。

### 本轮设计

根据“极简视觉 + 隐藏入口 + VVIP 尊享感”“商品不需要过多展示，最后跳入独立购买页面”的反馈，第二版只保留封面与开启后的邀请函。

- 封面为墨棕色 `#25221F`，中心封印支持顺时针描画、约 1.1 秒长按、直接进入按钮及键盘 Enter / Space。
- 开启后使用暖瓷白 `#EFEDE7`、墨棕文字 `#302B27`、灰褐色点缀；移除绿色大色块、商品长介绍和图库。
- 二级页面以居中邀请标题为核心，桌面下方采用短信正文与小幅商品图的并置排版；手机上下排列。一个主入口承接购买，页尾可以重新体验邀请。
- 当前主入口跳转到独立的 `purchase-preview.html`，并保留语言参数。该页明确说明是未接入购买的演示；没有编造价格、尺码、库存、购买期限或官方合作身份。
- 正式接入时替换购买链接，并由服务端校验实际资格。描画或长按仅是视觉交互，不构成安全验证。
- 自动语言检测、手动选择持久化、存储不可用容错、减少动态效果偏好均保留。

### 参考案例与适用范围

这些案例的用途不同；以下借鉴方向是针对本活动的设计判断，未复制它们的文案、品牌标识或图片。

| 参考 | 类型与可借鉴方向 |
|---|---|
| [JANAI COFFEE](https://janaicoffee.tokyo/) / [交互案例介绍](https://choooodoii.com/gallery/11868/) | 隐藏入口的体验参考。案例介绍顺时针描画 Logo 后切换隐藏页面；本示例转化为可直接进入的邀请封印。 |
| [Loro Piana — Milan Design Week 2026](https://lu.loropiana.com/en/cm/le/milan-design-week) | 真实品牌活动专题。以展览概念与分段内容组织活动，可参考先建立主题、再引导下一步的内容节奏。本活动进一步压缩为一屏邀请。 |
| [Aman — Owner Registration](https://www.aman.com/residence/owner/registration) | 真实客户权益入口，属于会员引导而非促销活动页。可参考面向已有身份客户的待客语气、清楚的权益说明与下一步行动。 |
| [Ashley Estimable — Luxury Event Microsite](https://www.ashleyrichemond.com/luxury-event-microsite) | 设计师发布的私人活动项目案例，非公开品牌活动页。案例介绍邀请、移动端及克制排版；身份和活动资料已由作者脱敏。 |

### 第二版验证

2026-09-22 使用独立无头 Chrome / Playwright 检查：

- 顺时针完整描画可打开；短按松开会复位，持续长按可打开。
- 直接进入、键盘开启、重新体验正常；开启后焦点落到邀请标题。
- 两种语言在 320 / 390 / 768 / 1440 像素宽度下均无横向溢出。
- 韩语设备自动韩文，其他语言英文；手动选择刷新保留。
- localStorage 不可用时仍能检测和切换语言。
- 手机触摸与减少动态效果模式正常。
- 主入口跳转独立演示购买页，韩语随链接传递。
- 浏览器无 JavaScript 错误；已检查桌面与手机截图。

本轮为独立 HTML 设计原型，没有改动商城运行时代码，未执行商城单元测试和 Nuxt 构建。

### 第二版文字可读性调整（2026-09-22）

- 保留墨棕封面、暖瓷白邀请页、标题层次和少量商品展示；正文改为桌面 16px / 手机 15px，行高 1.85。
- 浅色页面的辅助文字调整为 11–13px，购买入口为桌面 15px / 手机 14px；缩小辅助文字字距。封面说明和语言切换同步放大。
- 正文与说明色改为深灰褐色 `#60594F`，邀请标记等使用 `#6D6050`。这两种文字色与 `#EFEDE7` 背景的对比度分别为 5.9:1 和 5.22:1。
- 手机页尾改为两列，版权另起一行，为较大的文字预留空间。
- 重新检查韩英两版在 320 / 390 / 768 / 1440px 的布局、开封交互、语言保留和独立购买页跳转；无横向溢出或 JavaScript 错误。已更新桌面和手机截图，本地 HTTP 预览返回 200。

### 手套展示尺寸调整（2026-09-22）

- 按反馈将邀请页手套图片放大约三分之一：桌面 157×209 → 204×272px，手机 106×141 → 144×192px；窄屏使用 128×171px，较矮桌面使用 176×235px。
- 保留已确认的文字大小、配色和商品数量。韩英两版在 320 / 390 / 768 / 1440px 宽度及 1280×720px 视口检查通过，无横向溢出，商品说明与购买按钮没有重叠；已更新邀请页截图。

## 第三版：私人会所信笺（2026-09-22）

[打开第三版](previews/aramco-vip/v3.html) · [桌面邀请页](previews/aramco-vip/v3-invitation-desktop.png) · [手机邀请页](previews/aramco-vip/v3-invitation-mobile.png)

本地完整体验：<http://127.0.0.1:8765/v3.html>；直接比较二级页面：<http://127.0.0.1:8765/v3.html#invitation>。第二版完整保留。

### 设计调整

- 将二级页面呈现为独立信笺：暖纸白 #F3F0E8、浅灰米色外底、双层细边、低透明度程序纹理。纹理内嵌在 CSS 中，无外部图片或字体依赖。
- 顶部使用装饰性 O. 压印，连接封面印章；赛事信息与 VVIP 邀请标记位于左右两侧。压印对辅助技术隐藏。
- 英文标题减少斜体，仅强调 “you.”；韩文标题使用 400 字重和更简洁的断行。正文保留桌面 16px / 手机 15px，购买按钮至少 14px。
- 桌面左侧依次为称呼、邀请说明、品牌落款与购买入口；右侧单张手套采用更轻的倾斜角度、柔和阴影与小尺寸古铜分隔线。
- 手机使用单列阅读顺序：压印及活动信息、标题、邀请文字、手套、购买入口、页尾。较窄屏幕允许正常纵向滚动，保持文字可读。
- 手套展示尺寸：桌面 244×326px，平板 204×272px，手机 166×221px，窄屏 154×205px。
- 购买按钮跳转到 purchase-preview-v3.html，传递语言；该演示页返回第三版邀请函。未接入真实购买或身份验证。

### 验证

使用独立无头 Chrome / Playwright 验证韩英两版在 320 / 390 / 768 / 1440px 宽度下无横向溢出；查看桌面及手机截图。顺时针描画、短按复位、长按开启、直接进入、键盘开启、重新体验、语言持久化、存储不可用容错及减少动态效果均通过。购买及返回路径、直接二级页链接、图片加载和本地 HTTP 200 已确认，无 JavaScript 错误。

本轮仅增加独立 HTML 对比稿及相关截图、文档，没有修改商城运行时代码，未执行商城测试或 Nuxt 构建。

### Logo 衍生 OZ 徽记（2026-09-22）

按反馈将第三版封面与邀请页中的 O. 替换为基于现有 OZERO Logo 生成的 OZ 组合徽记。保留页头原始完整品牌 Logo，第一、二版不变。

- 工具：内置 imagegen；参考为 assets/ozero.svg 的浏览器渲染图。
- 项目资产：assets/ozero-oz-emblem.png，1254×1254px，RGBA 透明底；原生成文件保留。
- 展示：封面 64×64px，纸面桌面 50×50px、手机 40×40px。封面通过 CSS 提亮为浅金铜色；纸面维持深古铜色并增加轻微压印高光。图标为装饰，保留封印按钮的韩英无障碍名称。
- 两处图标加载、透明角像素、桌面与手机截图已检查；韩英布局、描画/长按/键盘/直接进入、语言持久化和购买跳转复检通过，无 JavaScript 错误。

生成提示词：

> Use the OZERO logo image just shown in the conversation as the visual brand reference. Create one refined supporting emblem for an exclusive invitation. Derive a compact interlocking O/Z monogram from the logo's bold geometric forms: a flattened rounded O and angular Z with horizontal terminals. Preserve recognizable brand geometry, balanced open negative space, legibility at 36 pixels. One centered emblem filling about 85 percent of square canvas. Flat solid warm dark bronze #786347 on a truly transparent background with alpha. No words, dots, serif letters, calligraphy, crown, laurel, shield, enclosing circular border, texture, shadow, mockup or baked-in embossing. Crisp vector-like edges and restrained private-club elegance. The webpage supplies the surrounding circular seal and subtle letterpress effect.

### 第一页开启易用性（2026-09-22）

第三版现以单击/轻触作为首要开启方式：

- 轻触印章中央或外圈即可打开。原来的文本链接改为高对比浅金色主按钮，通常至少 56px 高，小屏至少 52px。
- 提示改为 “Tap the seal to open your invitation.” / “인장을 가볍게 눌러 초대장을 열어 보세요.”；保留长按和顺时针完整描画作为可选交互。
- 普通开场动画从约 1.3 秒缩短至 0.8 秒；减少动态效果偏好仍直接切换，开启后焦点进入邀请标题。
- 单击允许最多 12px 手指移动。拖动超过阈值、未完成描画、指针取消、拖出印章后松开均不会被误认成单击。长按时明显移动会取消。
- 手机短屏采用紧凑标题和印章，隐藏重复的装饰标签与提示，确保主按钮首屏可见；其余邀请页设计保持不变。
- 两版语言在 320×568、360×640、390×667、390×844、768×900、1440×960 视口均检查无横向溢出，主按钮无需滚动即可看到；真实触摸事件单击开启通过。
- 鼠标单击、印章外圈点击、Enter / Space、可选长按/描画、拖动/取消防误触、再次体验和购买/返回流程通过，无 JavaScript 错误。封面桌面与手机截图已更新。

本轮浏览器检查脚本为 tmp/check-vvip-opening.py；原第三版综合脚本也已同步将短按预期改为打开。

### 封面视觉收敛（2026-09-22）

根据“浅金色主按钮削弱高级感”的反馈，第三版撤去实心按钮背景、双边框和固定宽度，改为低调的 14px 文字入口与细下划线。印章重新成为视觉中心，提示精简为 “Tap the seal to enter.” / “인장을 터치해 초대장을 여세요.”。

保留单击印章打开、约 0.8 秒开启、可选长按/描画及防误触逻辑。文字入口可点击区域仍至少 52px 高，在桌面、390px 手机和 320×568 短屏的韩英版均首屏可见。已检查印章触摸、文字入口与重新体验，更新两张封面截图。此前的浅金色主按钮记录属于已替换方案。


## Nuxt 实际实现与 Shopify 测试商品（2026-09-22）

### 页面入口

- 邀请页：`/private/aramco-korea`，封面点击 OZ 印章或文字入口打开邀请信。
- 独立购买页：`/private/aramco-korea/boutique`，可直接访问，不校验邀请卡或来源。
- 韩语页面使用相同路径加 `/ko` 前缀。首次根据浏览器首选语言判断：韩语显示韩语，其他语言显示英语；手动选择保存在 `ozero-vvip-language` Cookie。
- 从购买页返回使用 `?view=invitation`，直接回到邀请信，可再次体验封面。
- 延续已确认的深咖封面、OZ 印章与暖灰信笺；购买页增加独立商品画廊、尺码、数量和购物袋，复用现有 Shopify 购物车和结账流程。

### 已创建的真实测试商品

| 配置 | 值 |
| --- | --- |
| Handle | `ozero-aramco-korea-test-glove` |
| 商品 ID | `8834699952263` |
| 名称 | OZERO Golf Glove — Private Selection (Test) |
| 单价 | US$1.00 / 件 |
| 库存 | 总计 10：S 3、M 4、L 3 |
| 规格 ID | S 45912362090631 / M 45912362123399 / L 45912362156167 |
| 状态 | UNLISTED |
| 发布渠道 | Ozero Headless（207448932487） |
| 库存地点 | 商店地点（87947214983） |

使用用户提供的黑色手套照片；Shopify 商品图为原照片压缩上传版，页面使用本地原图经 Nuxt Image 输出。尺码为测试规格，并非已确认的正式 SKU。测试页面明确标注真实结账会收费 US$1 / 件；运费、税费按商店结账规则计算。

[Shopify 商品管理](https://admin.shopify.com/store/gv1j1n-cf/products/8834699952263)。未创建订单或提交付款。此实现没有部署到正式站点。

### 索引与访问

- 私享页面 HTML 设置 `noindex, nofollow, noarchive`；响应头设置 `X-Robots-Tag: noindex, nofollow`、`Cache-Control: private, no-store`。
- 英语、韩语和 Markdown 表示均由公共响应策略覆盖，移除私享页的 hreflang 输出并排除 sitemap。
- 测试商品的普通 `/product/{handle}` 路径也禁止索引。
- Shopify UNLISTED 状态使测试商品不出现在商品搜索、集合和推荐列表；按 handle 访问仍可购买。
- 不增加密码、来源校验或购买权限限制，不在主站导航添加入口。SEO 指令不等于访问控制。

依据：[Google noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing)、[Shopify ProductStatus](https://shopify.dev/docs/api/admin-graphql/latest/enums/ProductStatus)。

### 实现位置与替换商品

- `../app/pages/private/aramco-shenzhen/`：邀请页和购买页。
- `components/vip/`：页面外壳、印章、OZ 图标与购买表单。
- `app/assets/css/vip.css`：以 `.vip-experience` 限定的活动样式。
- `composables/useVipCampaign.ts`、`useVipProduct.ts`：双语文案及现有 ProductDetail 数据接口。
- `config/vip-campaign.ts`：路径、默认测试商品 handle、Cookie 和素材目录。
- `app/middleware/vip-language.ts`、`utils/vip-language.ts`：语言检测与切换。
- `public/campaigns/aramco-korea/`：三张手套图及 OZ 图标。

购买数据通过现有 `useProductDetail → API → adapter → ProductDetail` 链路获取，表单使用 `useProductPurchase`。替换正式商品时设置 `NUXT_PUBLIC_VIP_PRODUCT_HANDLE`，同步商品文案、图片、实际 SKU 和测试提示，并为新商品普通 URL 添加同等索引规则；不要仅替换 handle 就发布。

私享页停用普通商城布局和自动邮件订阅弹窗；购物袋和结账复用现有组件。保留键盘操作、44px 以上主要触控目标、减少动画偏好及开启后的焦点转移。

### 本地验证

已通过全项目 284 个测试文件 / 1,956 项测试、Nuxt typecheck、相关文件 ESLint 和 `pnpm build:dev`。最后补充普通商品 URL 索引保护后，相关 35 项测试再次通过。

浏览器检查覆盖英文/韩语、桌面 1440px、手机 390px 和 320px，购买页无横向溢出或 JavaScript 错误；HTTP 200、robots meta 和响应头均符合禁止索引设置。

Windows 本地启动发现 Nitro 错误外置 `scripts/deploy/captcha-providers.mjs` 路径，已在 `nuxt.config.ts` 对该文件设置精确 externals inline，保持验证码业务逻辑不变。预览端口须与 `NUXT_PUBLIC_SITE_URL` 一致，否则现有同源保护会拒绝购物车请求。


### 构建版端到端验收与当前预览

本轮最终构建成功。构建后的 Node 服务在 <http://localhost:3100/private/aramco-korea> 提供邀请页，<http://localhost:3100/private/aramco-korea/boutique> 提供购买页。

- 英文桌面、韩语手机：印章触摸、Enter 键打开、再次体验、语言手动切换与记忆通过。
- 商品画廊、尺码选择、数量增减及真实购物车加入通过（US / KR 市场，均为 USD）。
- 两种语言的结账准备接口均返回 HTTP 200，校验后的结账域名为 `shop.ozero.com`。未提交订单或付款；最终验收购物车商品已移除。
- 构建版邀请页、韩语购买页、测试商品普通页、Markdown 邀请页均返回 HTTP 200 与 `X-Robots-Tag: noindex, nofollow`。robots.txt 没有阻止爬虫读取这些页面的 noindex。
- 新截图保存在 `docs/previews/aramco-vip/runtime-{cover,invitation,boutique}-{en,ko}.png`。

当前预览使用构建后的 Node 服务，而非 Nuxt dev 的请求转发层。本地进程配置：`NUXT_PUBLIC_SITE_URL=http://localhost:3100`、`NITRO_PORT=3100`、`NITRO_HOST=127.0.0.1`、`NUXT_SHOPIFY_CHECKOUT_ALLOWED_HOSTS=shop.ozero.com`，并为本次进程生成临时限流 HMAC 密钥。其余配置从 `.env.development` 读取；没有改写环境文件或生产配置。

复现时，先按项目配置执行 `pnpm build:dev`（该项目 production build 的 site URL 校验只允许正式域名），再设置上述本地运行时变量，用 `node --env-file=.env.development .output/server/index.mjs` 启动。正式部署沿用生产密钥、域名及可信代理配置，不使用本地临时值。


## 恢复到当前分支（2026-09-23）

此前活动文件保存在 GitHub Desktop 创建的 stash 中，因此当前分支缺少 Nuxt 页面文件，线上访问活动路径返回 404。本次从 stash `bc826f7` 选择性恢复活动源码、图片、设计稿与测试，并将相关路由规则、商品配置、SEO 与邮件弹窗排除逻辑合并到当前分支；原 stash 保留。

没有恢复暂存中的邮件运维改动、其他商品文件或 skills-lock，也没有覆盖当前分支的排行榜、社交图标及 CAPTCHA 根别名导入修复。此前文档记录的 Nitro externals inline 方案是历史处理，当前沿用现有根别名修复。

同时完成先前的图片去重请求：独立购买页去掉第一张重复的透明正面图，只保留手背和手掌两张，图片计数从数据自动读取。邀请信仍保留透明手套图；Shopify 后台唯一主图没有删除。

恢复后的 Nuxt 文件自动生成以下路由，无须在 Shopify 或反向代理新增单独映射：

- `/private/aramco-korea`
- `/private/aramco-korea/boutique`
- 韩语路由在上述路径前增加 `/ko`。

这是工作区恢复，不会自动更新生产网站。正式站需要提交并部署包含这些文件的版本后才会生效。


本次恢复验证：

- `pnpm typecheck`、活动相关文件 ESLint、`pnpm build:dev` 均通过。
- 完整回归 290 个文件、1,974 项测试通过。首次运行有一个游客订单用例因测试 HTTP 端口触发 `fetch failed / bad port`；该用例与相关 64 项测试单独复跑通过，随后完整回归再次运行全部通过，没有为此修改业务代码。
- 浏览器实测英语 1440 / 320px、韩语 390 / 320px：邀请页 HTTP 200、自动语言识别、印章打开、进入购买页、两张图片切换、尺码选择、无横向溢出和无 JavaScript 错误。
- 购买页 robots meta 与邀请页响应头均保留 noindex。
- 构建版本地预览已启动，入口 <http://localhost:3100/private/aramco-korea>；购买页 <http://localhost:3100/private/aramco-korea/boutique>。启动配置沿用上一节的本地设置，日志为 `tmp/vip-restored-preview.log`。
- 新截图：`docs/previews/aramco-vip/restored-boutique-en.png`、`restored-boutique-ko.png`。浏览器验收结果：`tmp/vip-restored-browser-results.json`。


## 开场动画修复（2026-09-23）

Playwright CLI 在线上正常动画模式复现：信笺在挂载时已经带有 `visible`，第一帧就是 opacity:1，未执行淡入；后绘制的信笺还盖住了未打开的封面。顶部配色等固定 800ms 定时器结束后才切换，冷加载时手套图也可能随后才出现。此前仅使用减少动态效果的验收不能覆盖这个时序问题。

修复方式：

- 信笺始终挂载，封面状态下隐藏、inert 且 aria-hidden，并限制容器高度，不增加一屏隐藏内容的滚动区域。
- 手套图 eager 加载并 preload；封面点击后仅切换信笺显示状态，使浏览器能从 opacity:0 / translateY(14px) 过渡。
- 封面使用固定定位及明确的 z-index:10，信笺为 z-index:1，信笺随面板打开从后方露出。
- 仅邀请页顶部使用 difference 混合，使 Logo 和韩英语言按钮随各自下方移动的深色封面、浅色信笺保持对比；独立购买页头部保持原样。
- 用封面面板的 transform transitionend 完成开场并转移焦点；1200ms 定时器只作动画被取消或禁用时的后备。减少动态效果模式直接切换。
- 再次体验立即恢复隐藏初始状态，支持重复点击、印章、键盘及直接打开 `?view=invitation`。

### 可复用 Playwright CLI 回归

脚本：[verify-opening.cli.txt](previews/aramco-vip/verify-opening.cli.txt)。内容是 CLI `run-code` 接受的 JavaScript 回调，基于当前页面 origin 运行；不会下单、修改 Shopify 或提交付款。

```powershell
npx --yes @playwright/cli -s=vip-fix open http://localhost:3100/private/aramco-korea --browser chrome
npx --yes @playwright/cli -s=vip-fix run-code --filename docs/previews/aramco-vip/verify-opening.cli.txt
npx --yes @playwright/cli -s=vip-fix eval '() => window.__vipFixResults'
npx --yes @playwright/cli -s=vip-fix close
```

覆盖韩英桌面 1440×960、手机 390×844、短屏 320×568，以及减少动态效果模式；每组均检查首次打开和再次体验，共 16 次开场。断言包含实际中间透明度、封面前后层级、顶部对比度、transitionend 收尾、焦点、无横向溢出、隐藏信笺不增加滚动，以及购买入口的直接访问。


### 修复验收结果

- 最终构建上的 16 次开场全部通过；12 次正常动画均采到连续中间透明度（本机每次约 50 帧），顶部颜色状态与封面同时切换，完成后焦点进入邀请标题。
- 韩英各视口的手套图均在打开前加载完成，无 JavaScript 页面错误或横向溢出。
- 另以 Playwright CLI 移动设备上下文执行真实触摸 `tap`，以及禁用 CSS 面板过渡的后备收尾检查，均通过。
- ESLint、Nuxt typecheck、最终 `pnpm build:dev` 通过；完整单元测试重跑 290 个文件 / 1,974 项全部通过。
- 首次构建被旧预览进程的 Windows 原生模块文件锁阻塞，停止该进程后通过；首次完整回归有一项 `tracking-sync-routes` 测试出现 `fetch failed / bad port`，单独复跑及随后完整回归均通过，未改动物流或验证码业务代码。
- 本地构建预览：<http://localhost:3100/private/aramco-korea>。录像 `tmp/vip-fixed-final.webm`；逐项结果 `tmp/vip-motion-production-results.txt`。
- 以上为本地最终构建的验收结果；线上版本以对应提交的自动部署结果为准。

### 参考图中央区域改版（2026-09-24）

第一页中央区域按用户提供的参考图调整：赛事信息分为 ARAMCO KOREA CHAMPIONSHIP / PIF GLOBAL SERIES · 2026 两行；标题改为 Reserved / for you。移除原副标题，放大金色徽标圆环，增加顶部圆点与顺时针箭头。下方使用 Trace to reveal 和 OPEN INVITAION ↗（按用户指定拼写），入口文案由参考图的 ENTER 调整而来。

韩文对应为“오직 당신을 / 위한 초대”“원을 따라 초대장을 여세요.”与“입장하기”。保留语言检测、手动切换、点击、长按、描圈、键盘开场及 noindex 配置。页面顶部、底部与第二层邀请信沿用现有设计。

桌面圆环 232px，手机 200px，短屏 146px；印章图标占圆环宽高的 38%。小屏保留赛事文字及操作提示，横屏允许封面内部滚动以访问入口。

验收：定向 ESLint 与 pnpm build:dev 通过；Playwright CLI 覆盖桌面、韩英手机、韩英短屏及横屏 6 组布局，核对元素间距、图标居中与入口可见性，并验证完整描圈开场；原有 16 组开场动画回归通过。截图位于 tmp/vip-reference-mobile.png 和 tmp/vip-reference-desktop.png。

活动日期展示按要求统一为 07 — 11 OCTOBER（2026），同步覆盖首页封面、第二层邀请信及独立购买页。

顶部两行赛事信息使用项目已有的 MiSans 字体栈（var(--font-sans)），保留原字号、行高与字距。

第二层邀请信的赛事信息移至中央图标下方，居中显示 ARAMCO KOREA CHAMPIONSHIP · 2026，采用 MiSans，桌面与手机均适配。

第二层英文主标题改为 A private / viewing，viewing 单独换行并使用原有 title-secondary 强调色（#766449）；韩文标题保持原文。

第二层右上角移除 VVIP INVITATION / PERSONALLY RESERVED 两行标记，中央图标与赛事名称保持居中。

第二层手套英文图注先显示产品名 OZERO Golf Glove，再显示材质 Cabretta Leather Black，下方独立说明为 Fine perforations. Seams placed outward for a smooth feel against the skin.，限制行宽并自然换行；韩文图注保持原文。

第二层购买入口英文改为 EXPLORE，使用 18px 衬线字体，左对齐且垂直居中，保留右侧箭头。样式仅作用于此入口，不影响独立购买页按钮。

独立购买页移除主图下方的小缩略图预览，改为主图左下角的一组棕金色细线箭头切换正反面，取消圆形底色，以细竖线分隔，右下角保留图片序号。按钮维持 44px 点击区域与本地化名称，并支持键盘焦点。

### 商品图库居中与切换过渡（2026-09-24）

原图库用 Grid 内的相对高度承载 3:4 图片，图片实际高度超出展示框；桌面实测垂直中心偏差 26.23px 且底部被裁切。改为固定展示框中的绝对定位图片层，使用 contain 和中心对齐，完整保留原图。

两张图片提前加载；点击箭头后等目标图片加载完成再切换。采用 550ms 交叉淡化和 700ms 的轻微缩放（0.985 → 1），连续点击以最后请求为准。复用全局减少动态效果规则，系统启用时立即切换。主图箭头与编号始终位于图片层之上。

回归脚本：[verify-gallery.cli.txt](previews/aramco-vip/verify-gallery.cli.txt)，使用方式同开场脚本，在购买页所在 origin 执行。覆盖桌面 1440×960、手机 390×844、短屏 320×568 和减少动态效果模式，检查居中、裁切、交叉淡化、无空白、键盘返回及快速切换。修复前脚本复现偏移失败；修复后四组中心偏差均为 0px、无裁切，正常模式采到连续淡化帧，减少动态效果模式无过渡帧。

最终验证：ESLint、Nuxt typecheck 与 pnpm build:dev 通过；上述图库回归在最终构建上再次全部通过。本地开发预览已恢复至 http://localhost:3101/private/aramco-korea/boutique 。


## 2026-09-24 正式商品替换

当前代码已改用 TD-005 正式商品（Microfiber，22/23/24/25，USD 15.99）。上文 US$1、S/M/L、Cabretta 为历史测试记录，已被本次配置替代。完整商品、库存、图片及发布状态见 [导入记录](aramco-vip-product-import.md)。

购买页数量标签和加减控件统一左对齐，间隔 35px，避免宽屏下分散在整行两端；保留 44px 点击区域。

## 2026-09-28 邀请页视觉与文案融合

参考 `design/ozero-aramco-invitation.html` 的克制配色与亲近语气，保留 Nuxt 页面现有的印章开启、双栏信笺、独立商品页和购买交互。

- 封面改为深苔绿；信笺仍用浅纸色以维持正文对比度，绿色只用于标题强调与主要入口。
- 封面与信笺标题明确写出 Seoul Edition。邀请正文改为感谢到场者，并说明邀请函面向在现场收到卡片的来宾；入口改为 “VIEW THE SEOUL EDITION”，继续跳转现有商品页。
- 邀请信手套图改为桌面 290×386px、平板 250×333px、手机 190×253px、窄屏 172×229px。商品页同步使用 Seoul Edition 名称，保留价格、尺码、数量和购物袋流程。
- 保留项目此前指定的页面日期 `07 — 11 OCTOBER`。赛事公开赛程写的是 10 月 8—11 日；发布前需确认页面是否还包含 7 日来宾活动。
- 现有商品页可直接访问，未做卡片或来源验证。因此文案只说明邀请对象，不声称购买权限已被技术限制；引入真正的资格校验需要另行设计服务端规则。

本轮定向 ESLint、`git diff --check` 与 Nuxt 开发构建通过。构建时仅在命令进程中将 `NUXT_PUBLIC_SITE_URL` 设为允许的 `https://ozero.com`，没有修改 `.env.development`。本地 Chrome 检查英文桌面与 390px 手机、韩文 320px 手机和 768px 平板：无横向溢出；印章页的直接开启、邀请函到韩文商品页的跳转、商品价格与尺码显示正常。未进行下单或付款。

## 2026-09-28 参考开场与第二页重做

按最新方向，邀请入口改为自动播放 `design/ozero-aramco-invitation.html` 的开场：浅灰背景、OZERO Logo 横向揭示、Aramco Korea Championship 逐行显现、0–100 数字及细线进度、Seoul · 2026 停留、淡出。视觉顺序沿用参考稿；按后续要求延长 Logo 揭示、赛事标题展示和结尾定格，正常播放约 5 秒。系统设置减少动态效果时直接进入内容页；由购买页返回时通过 `?view=invitation` 直接显示内容页。

第二页采用浅灰色背景 `#EEEEEC`，保留参考稿的苔绿、字体层级与产品焦点，重新编排为简洁的双栏产品展示；手机改为标题、产品、短笺、入口的单栏顺序。移除了印章描圈及纸张边框。韩英切换、商品图预加载、独立购买页、价格尺码和购物袋流程继续使用现有实现。此前的“视觉与文案融合”段落记录的是这一版之前的状态。

独立购买页随后同步为 `#EEEEEC` 浅灰底，商品图展示区使用更浅的中性灰，分隔线、图框和规格控件边框改为中性灰；价格、尺码、数量和购物袋交互保持原有逻辑。

尺码选择标题右侧新增全站共用的 `SizeChart` 入口，打开现有英韩本地化弹窗。弹窗按需从 Shopify Metaobject 读取全站尺码表，活动购买页初始显示覆盖此商品 22–25 码的男款组；可切换单位、查看测量方法及进入完整指南。入口位于禁用中的尺码选项区域之外，购物袋操作进行时仍可查看指南；关闭弹窗不会改变所选尺码或数量。尺码数据及维护方式见 [Size Guide](size-guide.md)。

验证：英文桌面及韩文购买页均可打开弹窗并读取男款尺码；韩文 390px 手机下弹窗与文档宽度均为 390px，无横向溢出。尺码选择 24 后打开指南，购买按钮保持可用。定向 ESLint、Nuxt typecheck、现有 `SizeGuide` 组件测试（2 项）、`pnpm build:dev` 与 `git diff --check` 通过。未执行加购或结账。

购买页定向 ESLint 与 `git diff --check` 通过；本地 Chrome 在桌面和 390px 手机宽度下确认页面背景为 `rgb(238, 238, 236)`，手机无横向溢出，商品图、价格与尺码选项正常显示。

购买页进一步与邀请内容页统一：页眉及赛事信息使用同一宽度和细线，主标题改为小字号 OZERO 加大字号 Seoul Edition，移除购买区装饰印章与 “PERSONALLY RESERVED”，使用同款联名小标题。商品图区域去边框，尺码选中态与购买按钮改为苔绿实色；保留正反面切换、价格、尺码、数量及购物袋操作。桌面和 390px 手机、韩文 320px 窄屏均无横向溢出；实测选择 22 码后购买按钮可用，商品图可切至 02 / 02。未提交购买请求。

## 2026-09-28 材质展示文案

此前按用户要求，仅将活动页展示文案改为 “Cabretta Leather”，没有修改商品数据。后续已将邀请内容页的商品图注和图片替代文本、购买页的本地商品名、韩英介绍、展开详情与商品图替代文本统一改回 “Microfiber”。购买页继续使用本地活动名称，不直接渲染 Shopify 返回的 “Professional Microfiber Golf Gloves” 标题。

Shopify 中当前绑定的 TD-005 商品标题、描述和导入记录均标为 Microfiber；商品数据、购物袋与结账信息未修改。原始 `design/ozero-aramco-invitation.html` 参考稿保留原样。此前 Cabretta Leather 版本的定向 ESLint、`git diff --check` 和 Chrome 核对记录属于历史验证结果。

改回 Microfiber 后，定向 ESLint 与 `git diff --check` 通过；本地 Chrome 已核对韩文邀请页图注与图片替代文本，以及英韩购买页的商品名、介绍和展开详情。

邀请文案说明页面面向现场收到卡片的来宾。购买页当前仍可直接访问，没有卡片资格校验；页面不声称权限已经被技术限制。活动日期保留此前指定的 `07 — 11 OCTOBER 2026`，发布前需确认 7 日是否包含来宾活动。

本轮验证：定向 ESLint、Nuxt typecheck、`pnpm run build:dev` 与 `git diff --check` 通过。本地 Chrome 捕捉到 Logo、赛事文字和数字进度的实际开场画面；桌面 1707px、手机 390px、韩文窄屏 320px 的内容页均可访问，窄屏无横向溢出。韩文入口可进入显示 US$15.99 与 22/23/24/25 尺码的独立商品页；返回邀请页时跳过开场。未进行下单或付款。预览：<http://localhost:3102/private/aramco-korea>。
## 2026-10-28 微信小店直链

用户提供正式 HTTPS 地址后，邀请页的 **Explore the Shop** 改为通过 `NuxtLink external` 在当前窗口打开 `https://store.weixin.qq.com/shop/a/Y6jsJI9MtnvhZYk`。按钮下方提示同步改为访问微信小店查看商品详情、尺码和价格。

不再经过站内图片页；`/private/aramco-shenzhen/wechat-shop` 及 `public/image/wxshop.JPG` 保留备用。目标店铺页面的展示和微信唤起效果仍需手机真机确认。

本次仅调整入口地址及文案，定向 ESLint、Vue 模板编译、外链地址精确核对和 `git diff --check` 通过；未重新运行完整构建。

## 2026-10-28 微信小店图片页（备用）

邀请页的 **Explore the Shop** 改为进入 `/private/aramco-shenzhen/wechat-shop`，使用现有 `VipShell` 外壳、浅灰背景和响应式居中布局。完整展示用户提供的 `public/image/wxshop.JPG`（商品卡片及微信小店商品码），通过 `NuxtImg` 呈现，保留图片原始比例及原生长按菜单，不拦截触摸或右键操作。

页面用中英双语提示微信内长按识别二维码，电脑端使用手机微信扫一扫；另提供“Open original image”链接便于打开原始 JPG。返回邀请页时带 `?view=invitation`，跳过开场。页面复用活动语言中间件和私有路由的搜索引擎排除策略，设置 `noindex, nofollow, noarchive`。

图片内容为商品分享码，最终打开的商品及能否长按识别由微信决定，仍需真机确认。此前直接口令和复制方案保留为历史记录。

验证：两个页面的定向 ESLint、活动路由单元测试（15/15）、`git diff --check` 和开发构建通过。构建进程临时设置 `NUXT_PUBLIC_SITE_URL=https://ozero.com`，未修改环境文件。HTTP 检查确认邀请页入口、新页状态、双语提示、返回链接、noindex、NuxtImg 渲染图片及原始 JPG 均正常；浏览器预览工具无法连接，未完成手机布局或微信长按识别的真机验证。

## 2026-10-28 微信小店直接访问试验（历史）

按用户“先试试”的要求，邀请页 `/private/aramco-shenzhen` 的 **Explore the Shop** 使用原生 `<a>`，`href` 原样设置为 `#微信小店://OZERO奥哲/hsKfbcCv5bTIwcf`，在当前窗口尝试打开，不再复制口令。保留按钮视觉和键盘聚焦提示，页面提示在微信中尝试访问。

该地址以 `#` 开头，普通浏览器会将其解析为当前页面的 URL fragment。此改动仅供验证微信内是否识别该地址，尚未确认能打开店铺；没有将口令拼造成未经验证的 `weixin://` 地址。需在微信真机打开页面并点击入口确认结果。

本次试验通过页面定向 ESLint、Vue 模板编译和 `git diff --check`；确认入口完整保留原始地址，URL 解析结果为当前页面加 fragment。未重新运行完整构建，未验证微信真机行为。

## 2026-10-28 微信小店入口（复制方案，历史）

邀请页 `/private/aramco-shenzhen` 的店铺按钮改为 **Copy WeChat Shop Code**，点击复制用户提供的完整口令 `#微信小店://OZERO奥哲/hsKfbcCv5bTIwcf`。复制成功后提示打开微信并粘贴口令；自动复制失败时显示只读口令输入框，供用户手动复制。提示通过无障碍状态区域播报，复制期间按钮禁用，避免重复操作。

该口令不作为网页 URL 使用，不会直接跳转或自动打开微信。自动复制依赖浏览器 Clipboard API 及其权限（通常要求 HTTPS 或 localhost）。验收时应分别检查允许和拒绝剪贴板权限的情形，并在微信中确认口令对应的店铺；微信内访问尚需真机验证。

验证：页面定向 ESLint、`git diff --check` 和开发构建通过（构建进程临时设置 `NUXT_PUBLIC_SITE_URL=https://ozero.com`，未修改环境文件）。使用实际页面脚本验证了完整口令复制、复制中和成功状态，以及权限拒绝、Clipboard API 不可用时的失败状态；未进行浏览器界面及微信真机验证。

## 2026-10-27 店铺跳转链接（历史）

邀请页 `/private/aramco-korea` 的 **Explore the Shop** 按钮通过外链在当前窗口打开用户提供的淘宝店铺短链 `https://c.tb.cn/h.jeKFTxQYvsZI7sz?tk=hRyyTy0cQ1j`，替代此前的 `https://ozero.tmall.com/`。按钮文案与样式保留，独立购买页仍可通过原地址直接访问。

# 2026-10-26 活动地名文案更新

邀请页与独立购买页中的 Korea、Seoul 展示文案统一替换为 Shenzhen，覆盖开场、页面标题与描述、商品名称和说明、图片替代文本、无障碍提示及页脚。活动仅提供英语版本，已移除韩文文案、语言切换及浏览器语言自动选择；旧 `/ko/`、`/ja/` 活动链接以 302 跳转至英语地址，保留查询参数和 hash。现有 `/private/aramco-korea` 路由、资源路径和内部样式名称保留。下文韩英双语说明属于历史实现记录。
