# 邮件服务精简设计

用户已于本会话确认整体方案并发送 begin。目标：Shopify Basic、不新增付费套餐，减少自建邮件维护。

## 职责
Shopify Customer Accounts 负责登录及原生 Profile 邮箱变更；Shopify 标准通知负责订单；Flow + Messaging 保留营销；Resend 负责 Contact（发件域 updates.ozero.com）及未来到货提醒；Mailu 保留。到货提醒本轮保持关闭。

## 原生换绑
在自建资料页保留邮箱显示，将编辑入口改为新标签页打开本站受保护的 /api/shopify/auth/profile 路由。路由从已配置店铺的 Customer Account discovery 得到 shop ID，严格校验 Shopify URL，再跳转官方 Profile。Nuxt 每次读取有效账户会话时向 Customer Account API 核验当前 ID/email，变化或授权失效时删除本地会话并要求重登；上游故障返回错误而不伪装退出。保留旧撤销账本以兼容历史会话，停用旧 start/verify 写接口（410）。不保存或生成新 OTP。

## 发信
复用现有 Resend HTTPS 适配器及附件/Reply-To/幂等限制；Contact 显式配置 provider/from/key/to，避免依赖已停用的换绑功能配置。服务端密钥不进 Git。营销同意留在 Shopify，不同步到 Resend，不补发老订阅者欢迎邮件。

## 切换与退役
先本地回归与构建，再核验正式 Resend 域名、生产配置与 Shopify welcome workflow。完成受控真实验收后发布。Plunk 必须在业务验收、队列/回调/历史链接依赖排查和备份后才可停止。Mailu 共享的 SES identity、DNS 与凭据不能删除。任何未能完成的远端验收明确记录，不把代码完成写成上线完成。

## 验收
原生 Profile 链接可信且匿名受保护；旧验证码接口不再发信或写客户；多标签页/有效旧 token 能发现邮箱改变；上游失败安全报错；联系表单保留附件与 Reply-To；欢迎标签防重/营销退订不变；单元测试、i18n、构建通过。
