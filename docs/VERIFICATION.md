# 2.9.0-beta.1 验收记录

状态：已发布为 GitHub Prerelease。未完成真实 GUI 和另一台机器安装验收。

- 源码标签：`v2.9.0-beta.1`，发行对应提交 `7c7f35e`。
- GitHub CI：[51269704134](https://github.com/fanjingtaoboy-dotcom/dsh-hybrid-workspace-v2/actions/runs/51269704134)，结果 success。
- GitHub 发行附件 SHA-256 与本地候选包一致：`39c0ce9b2f13c8a314149199bb17a9b80ce655cea1aad710eeb57a9aa9d260a1`。
- main 中的发布状态文档随后更新；已发布标签和附件不覆盖。

## 已验证

- 当前宿主契约检查：DSH 0.3.0-rc.4；sessionReferenceResolver.prepare 只接受 provider/model 路由字段，sessionQuery.readSession 可读取来源持久化事件。
- `npm test`：13 项通过。
- lib/index.js、lib/client.js、lib/store.js 语法检查通过。
- apply/pre-step 测试覆盖整个会话/最近3次 × 持续/一次四组合，第二次发送时持续关联继续注入、一次性关联不再次注入。
- 最近3次使用完整事件文字，排除更早一组、思考块和插件注入消息；非活动来源无需先创建 Agent；1000 字符样本完整保留。
- 读取失败、中断、完整会话接口没有返回引用资料时，不消耗一次性关联。
- 状态归一化和 consumed 状态处理有单测。

## 验证边界

测试以合成来源及宿主替身驱动真实插件入口，未实际调用模型。不能由此声称远端安装、浏览器 UI、模型回答质量或跨设备恢复已经通过。

整个会话由宿主管理预算与截断；最近3次只整理已保存的可见文字，不包含附件原件、工具结果和思考块。一次性停用不会删除目标会话已保存的上下文。

## 发正式版前

在干净 profile 安装候选包；在界面完成四组合选择与两次发送；验证标题/路径显示、刷新后关联状态、禁用与重载；备份状态后执行一次升级与回滚；最后验证公开安装包下载。
