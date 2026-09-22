# GTM 配置交接

2026-09-11，目标容器 `GTM-NC2VH8NF`、GA4 `G-91VYTDNK7B`。按本轮约定作为测试配置。

- `workspace-before.json`：通过 GTM 官方导出界面下载的原始工作区备份；9 个自定义变量、5 个内置变量，未有标签、触发器或模板。
- `ozero-test-container.json`：本次已合并导入的配置源文件，18 个标签、17 个精确匹配触发器、20 个自定义变量、1 个模板。原有 9 个变量完整保留。GTM 导入后会重新分配新增实体 ID，此文件不是保存后的官方导出。
- `ozero-consent.tpl`：自有同意模板，只写四个 consent 状态，不读取 Cookie、不发网络请求。

本地验证已检查原有变量保留、标签变量/触发器引用、禁止购买事件、分析标签的 analytics_storage 门控；模板源代码覆盖 16 种 granted/denied 组合与默认/非法值场景。此验证不替代 GTM 导入编译、模板权限校验或真实 Google 接收。

当前状态：**已成功合并到 Default Workspace（workspace 2），尚未发布**。导入预览确认 47 个新增、0 个修改、0 个删除；保存后工作区显示 56 个待发布新增项（包含原先 9 个变量）。浏览器上传权限问题已由用户开启“允许访问文件网址”解决；GTM 暂时通信失败经重新加载后恢复。

2026-09-22 补齐：结账自定义事件与标签已在源文件和 GTM 工作区从 `ozero_checkout_redirect` / `checkout_redirect` 改为 `ozero_begin_checkout` / `begin_checkout`。工作区仍未发布，需先在新生产 release 上完成 Preview / Tag Assistant 验证。

已在 GTM 界面核验完整 18 个标签及其触发条件、GA4 基础标签的 `G-91VYTDNK7B` / `send_page_view=false` / 清理后页面变量 / analytics_storage 额外同意要求、page_view 参数、同意更新的四个 DLV 映射和无需额外同意。模板权限显示四项 consent 均为 read=false、write=true。点击 Preview 后进入目标容器的 Tag Assistant 网站连接界面，未见编译错误；没有连接店面发送测试事件，因此不作为 Google 接收或运行时同意的验收证据。

查看工作区：[GTM 配置](https://tagmanager.google.com/#/container/accounts/6376296809/containers/263842048/workspaces/2/tags)。不要在未完成下述联调前将工作区保存视作上线。

后续还需完成 GTM 校验、Shopify 隐私配置、GA4 增强型衡量核对、Preview/DebugView 验证；Google Ads AW ID 未提供，当前未增加 Ads 标签。Nuxt 不发送 purchase，购买继续由 Shopify 官方应用负责。
