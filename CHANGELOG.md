# Changelog

## 2.9.0-beta.1 — 跨会话关联公开预发布准备

- 将引用范围与关联方式分开：整个会话/最近 3 次对话，以及持续/仅一次。
- 来源列表显示会话标题及宿主提供的工作目录。
- 补充真实内容选择测试；旧版 7 项测试只覆盖配置与消费函数，不代表四组合端到端验证。
- 新增发布验收、备份回滚说明和 GitHub CI。
- 保留上游 MIT 版权；首次公开发行的验证范围将在 Release 中列出。

## 2.8.3

- Organized the plugin as an independent workspace project.
- Added localized bundle metadata, icon, detail documents, and a reproducible core smoke test.
- Kept profile installation separate from workspace source changes.
