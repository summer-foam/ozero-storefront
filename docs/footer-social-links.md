# Footer 社媒链接

全站 Footer 在法律信息上方显示 OZERO 官方社媒入口。布局参考 Vuori 页脚的克制图标行：品牌图标使用单色、无装饰卡片，桌面和移动端均保留 44px 点击区域。

## 配置位置

链接统一维护在 [`config/social-links.ts`](../config/social-links.ts)，Footer 组件不硬编码平台或地址。

每个条目包含：

| 字段 | 说明 |
|---|---|
| `id` | 稳定的平台标识，用作列表 key |
| `label` | 外链的可访问名称和悬停提示 |
| `href` | 完整 HTTPS 地址 |
| `icon` | 项目本地 `ozero-social` Iconify 集合中的图标名 |

当前配置：

| 平台 | 地址 | 核验方式 |
|---|---|---|
| Facebook | <https://www.facebook.com/ozeroglove> | 品牌方确认 |
| Instagram | <https://www.instagram.com/ozeroglove/> | 品牌方确认 |
| TikTok | <https://shop.tiktok.com/us/store/ozero-gloves/7496099043367225841> | TikTok Shop 的 OZERO GLOVES 店铺页及企业主体信息 |

社媒图标数据维护在 [`config/social-icons.ts`](../config/social-icons.ts)。该文件只包含 Footer 实际使用的三个 SVG，Nuxt 配置同时将服务端图标集合限制为 `lucide` 加这个项目内集合，避免 Nitro 把完整的 Simple Icons 数据集打入服务端 bundle 并耗尽构建内存。

如需增加平台，需要同时在社媒链接数组和本地图标集合中添加对应条目。不要重新安装完整的 `@iconify-json/simple-icons` 集合，也不要加入空地址、搜索结果页或尚未确认归属的账号。

## 交互与无障碍

- 所有社媒链接在新标签页打开，并带 `noopener noreferrer`。
- 图标对屏幕阅读器隐藏，链接本身通过平台名称提供可访问标签。
- 键盘焦点沿用 Footer 的白色高对比轮廓。
- 普通指针悬停时仅提高图标亮度并轻微上移；减少动态效果偏好下取消位移动画。
- 社媒导航名称已覆盖英文、日文和韩文词典。

## 验证

```bash
pnpm test -- test/unit/components/layout/AppFooter.social.test.ts
pnpm test
pnpm typecheck
pnpm build
```

生产构建日志应显示 `ozero-social` 已加载 3 枚图标，且不再出现 `simple-icons` 本地集合。视觉验收至少检查 1440×1000 和 390×844，确认图标不挤压法律链接、点击区域足够且 Footer 无横向溢出。
