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
| `icon` | Nuxt UI / Iconify 图标名 |

当前配置：

| 平台 | 地址 | 核验方式 |
|---|---|---|
| Facebook | <https://www.facebook.com/ozeroglove> | 品牌方确认 |
| Instagram | <https://www.instagram.com/ozeroglove/> | 品牌方确认 |
| TikTok | <https://shop.tiktok.com/us/store/ozero-gloves/7496099043367225841> | TikTok Shop 的 OZERO GLOVES 店铺页及企业主体信息 |

如需增加平台，只在配置数组中添加完整条目，并确保对应 Iconify 图标集合已作为本地依赖安装。不要加入空地址、搜索结果页或尚未确认归属的账号。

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
pnpm build:dev
```

视觉验收至少检查 1440×1000 和 390×844，确认图标不挤压法律链接、点击区域足够且 Footer 无横向溢出。
