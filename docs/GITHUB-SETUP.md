# GitHub 仓库创建资料

状态：公开仓库及 `v2.9.0-beta.1` 预发布已创建；本文件保留创建资料与后续发行约定。

- Owner：`fanjingtaoboy-dotcom`
- Repository name：`dsh-hybrid-workspace-v2`
- Visibility：Public
- Description：让对话里的资料继续发挥作用：为 DeepSeek Harness 提供跨会话关联、持续或一次性引用，以及工作区记忆与管理面板。
- Topics：`dsh-plugin`、`deepseek-harness`、`session-context`、`productivity`
- 首页标题：跨会话关联 · Hybrid Workspace
- 首个版本：`2.9.0-beta.1`（预发布）

创建空仓库，不额外生成 README、gitignore 或 License；项目已有这些文件，保留 MIT 上游版权。

## 公开内容

只上传这个插件项目：运行代码、合成测试、当前使用文档、MIT 许可证、GitHub CI 和变更记录。不要上传整个插件开发工作区、DSH profile、真实会话、状态文件、日志、个人维护记录或凭据。旧本机安装/重启脚本已经从公开文件清单排除。

## 首次发布

完成测试并创建本地提交后，推送 main；以通过验收的同一 commit 创建 `v2.9.0-beta.1` tag。Release 勾选 Pre-release，并上传独立安装包和 SHA-256。发布记录区分自动化测试与真实 DSH 界面验收，不能把配置单测当成端到端验证。

## 上游关系

基于 `https://github.com/zuoyuan333/dsh-hybrid-workspace-v2`，保留原 LICENSE，并在 README 说明本分支跨会话关联的变化。不与同包名、同插件 ID 的上游同时安装。
