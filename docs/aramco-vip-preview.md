# Aramco Korea Championship 贵宾活动页 HTML 示例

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
