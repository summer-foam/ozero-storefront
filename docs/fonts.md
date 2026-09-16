# 日韩可变字体、分片与 CDN 托管

## 当前方案

英文和拉丁文字继续使用 `public/fonts/MiSans-Latin.woff2`。日语页面补充 **Noto Sans JP**，韩语页面补充 **Noto Sans KR**，两套字体均保留 **100–900 可变字重**，采用 SIL Open Font License 1.1。授权原文随字体保存在 `public/fonts/noto/OFL-JP.txt` 与 `OFL-KR.txt`。

原始 TTF 来自 [Google Fonts 官方仓库](https://github.com/google/fonts)，固定提交、下载地址和 SHA256 见 `scripts/fonts/sources.json`。原始 TTF、下载缓存和用户提供的 `MiSans Global _ALL` 不进入发布产物。这两套字体在 Nuxt 构建时直接使用已提交产物，无需访问 Google Fonts，也不执行字体切片。

`app/app.vue` 根据当前 locale，在 SSR 和客户端切换时选择 `config/noto-fonts.json` 中的字体 CSS；英文页面不引入日韩 CSS。`app/assets/css/main.css` 根据 HTML 的 `lang` 设置字体顺序：MiSans → 对应 Noto → 系统回退。各分片用 `unicode-range` 声明字符范围，浏览器只下载页面实际用到的分片；采用 `font-display: swap`。保留现有 MiSans preload，日韩分片不做全量 preload。

### 如何切片

1. 将当前语言 JSON 文案中出现的字符合成一个常用分片。
2. 其他字符参考 Google Fonts 的 JP/KR 范围表分片，范围快照保存在 `scripts/fonts/ranges-{jp,kr}.json`。
3. 原始 TTF 中未被范围表覆盖的字符，每 200 个生成一个补充分片。
4. 排除现有 MiSans 拉丁字体已覆盖的字符，保留 OpenType 排版特性与可变字重。字形闭包中的辅助字形保留，但字符映射只暴露当前分片负责的范围。
5. CSS 和 WOFF2 文件名均包含 SHA256 的前 12 位。生成器保留已有哈希文件，确保更新期间打开的旧页面还能加载旧字体。

此方案参考 [dsrkafuu/misans](https://github.com/dsrkafuu/misans) 的 `unicode-range` 思路，但使用 Noto 日韩原字体和可变字重，保留范围表以外的字符，并针对本站文案合并常用分片。无需发布 npm 包或依赖第三方 jsDelivr 包。

增加或修改译文不会造成原字体范围内的缺字；新字会使用其所在的其他分片。文案大量变化时可以重新切片，重新优化常用分片。

2026-09-16 生成结果（完整字库总量不等于页面下载量）：

| 语言 | 分片数 | 字符数（已排除 MiSans 覆盖） | 全部分片 | 界面常用分片 |
| --- | ---: | ---: | ---: | ---: |
| 日语 | 123 | 16,502 | 5,288,336 字节 | 225,188 字节（约 220 KiB） |
| 韩语 | 152 | 22,944 | 5,209,624 字节 | 53,392 字节（约 52 KiB） |

常用分片覆盖当前所有本地化 JSON 文案；商品、博客等动态内容可能触发其他分片。字体实际请求量以页面 Network 为准。

## 重新生成与验证

在项目根目录运行（PowerShell）：

```powershell
python -m venv tmp/font-tools
tmp/font-tools/Scripts/python.exe -m pip install -r scripts/fonts/requirements.txt
node scripts/fonts/download-noto.mjs
tmp/font-tools/Scripts/python.exe scripts/fonts/subset-noto.py --workers 2
tmp/font-tools/Scripts/python.exe scripts/fonts/verify-noto.py
pnpm build:dev
```

下载器校验源文件 SHA256，重复执行时复用已校验的本地文件。若更换字体版本，需先审阅新版本，再更新来源、校验和及必要的范围快照。不要用新的文件覆盖旧哈希 URL。

生成产物：`public/fonts/noto/{ja,ko}/*`、授权文件、`config/noto-fonts.json`，需要随代码提交。`verify-noto.py` 检查 CSS 与实际字符映射、互不重叠的范围、原字体覆盖完整性、可变轴、内容哈希，以及当前全部日韩界面文案和 11,172 个韩文音节。

### 本次验证

- 字体产物校验通过；日文常用分片重复生成得到相同哈希。`.gitattributes` 固定快照、生成 CSS、授权文件的换行符，避免 Windows/Linux checkout 改变校验结果。
- `pnpm build:dev`、`pnpm typecheck` 通过。Windows 沙盒首次构建在 Nitro 依赖追踪阶段出现用户目录 `readlink EPERM`，使用所需权限重跑后通过。
- `pnpm test --maxWorkers=2`：245 个测试文件、1,445 项测试全部通过（Vitest/esbuild 同样需要解除沙盒的用户目录读取限制）。
- Chromium 实测三语 `/size-guide`：英文只加载 MiSans；日韩各请求 MiSans、一个对应语言 CSS 和一个 Noto 常用分片。Rendered Fonts 确认标题使用对应 Noto，100、400、550、700、900 的 Font Loading API 检查通过，没有字体解码错误。
- 使用实际国家选择弹窗完成日本 → 韩国 → 美国切换，CSS 和字体顺序均随语言更新；返回美国后移除 Noto CSS。
- HTTP 实测三语 SSR 输出正确的字体 CSS；哈希 CSS/WOFF2 返回一年缓存头，缺失字体返回 `404` 和 `no-cache`。尚未部署至线上，因此未验证实际 Cloudflare HIT。

## 在现有 DigitalOcean + Cloudflare 上加速

**推荐继续同域自托管**：字体随 Nuxt 输出进入 Docker 镜像，由现有反向代理提供 `/fonts/noto/*`，再交给 Cloudflare CDN 缓存。无需单独的字体服务器、npm 包或 CDN 域名，也无需额外跨域字体配置。

1. 按现有发布流程部署包含字体产物的版本。
2. 确认网站域名的 Cloudflare DNS 为代理状态（橙云），并关闭用于调试的 Development Mode。
3. 本项目已为 `/fonts/noto/ja/**` 和 `/fonts/noto/ko/**` 配置 `Cache-Control: public, max-age=31536000, immutable`。这些目录只包含带内容哈希的 CSS 和 WOFF2。
4. 检查 OpenResty/1Panel 现有反向代理没有覆盖这些路径的缓存头，也没有用指向其他磁盘目录的静态 location 截走 `/fonts/`。此方案不需要修改已有 `/_nuxt/` 共享资源配置。
5. Cloudflare 默认识别 CSS、WOFF2 为可缓存扩展名，通常不需要额外规则。若已有“全站绕过缓存”规则，应对 `/fonts/noto/ja/`、`/fonts/noto/ko/` 设置更高优先级的 Cache Rule，允许缓存、遵循源站 Cache-Control，Browser TTL 也遵循源站。不要把账户、购物车、API 或 HTML 页面一起设为永久缓存。

官方参考：[默认缓存行为](https://developers.cloudflare.com/cache/concepts/default-cache-behavior/)、[源站缓存控制](https://developers.cloudflare.com/cache/concepts/cache-control/)。实际 Cloudflare 命中与边缘缓存配置需要部署后验证，本次代码修改不会直接修改线上 Cloudflare 或 1Panel 设置。

### 上线验证

从 `config/noto-fonts.json` 取当前 stylesheet 路径，再从 CSS 中选择一个 WOFF2。对真实域名同一个资源连续发起两次 GET，检查响应头（HEAD 不作为首次填充缓存的检查依据）：

```powershell
# 用真实域名及 manifest 中的哈希路径替换示例。
curl.exe -sS -D - -o NUL https://ozero.com/fonts/noto/ja/font.HASH.css
curl.exe -sS -D - -o NUL https://ozero.com/fonts/noto/ja/font.HASH.css
```

预期：200、正确的 Content-Type、上述 Cache-Control；Cloudflare 缓存填充后通常看到 `CF-Cache-Status: HIT` 和 `Age`。若为 BYPASS/DYNAMIC，检查缓存规则、Development Mode、源站 Set-Cookie 和代理配置。首次 MISS 正常；缓存允许提前逐出，`max-age` 不是边缘驻留时长保证。

浏览器 Network 禁用本地缓存，分别访问 `/`、`/ja`、`/ko`：英文不请求 Noto；日韩只请求对应 CSS 及用到的 WOFF2；切换语言后字体和 HTML lang 一致。查看 Computed/Rendered Fonts 确认拉丁文字为 MiSans、日韩文字为对应 Noto。

### 更新、回滚与进一步扩展

保留旧哈希资源，至少覆盖旧页面缓存、开放标签页和回滚窗口；本生成器不会主动删除它们。新 CSS URL 随产物内容变化，正常更新无需清空字体缓存。回滚到较旧镜像时，新版本页面可能仍请求新哈希；发布系统若要求这些页面也不中断，应把字体历史版本同步到持久静态存储并先上传资源、再切换应用。

当前字体规模可以随网站部署。只有后续需要独立发布、跨多个站点复用、或单独保留长期历史版本时，再考虑 R2/对象存储加自定义 CDN 域名；届时需要保留相对 CSS 路径结构、设置字体 CORS，并调整 manifest 的资源地址。
