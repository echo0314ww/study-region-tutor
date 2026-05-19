## 概要

<!-- 简要描述本次改动 -->

## 改动类型

- [ ] Bug 修复
- [ ] 新功能
- [ ] 重构
- [ ] 文档
- [ ] CI / 工程化
- [ ] 安全 / 隐私
- [ ] 其他

## 测试

- [ ] `npm run validate` 通过
- [ ] 如涉及构建、代理或发布链路，已额外运行 `npm run build:check` 和相关 `node --check ...`
- [ ] 已进行手动测试

## 用户可见变化

<!--
如有用户能看到的变化，请说明：
- 新增 / 调整的设置项、按钮、文案、快捷键
- 是否需要在 src/renderer/src/guides.ts 中更新整体功能向导 / 本版本新增向导
- 是否需要更新 CHANGELOG.md / RELEASE_NOTES.md / announcements/releases.json
- 截图前后对比（如涉及 UI）
-->

## i18n / 文档

- [ ] 新增的用户可见文案已同时在 `zh-CN.ts` 和 `en.ts` 添加，未硬编码字符串
- [ ] 涉及流程或安全边界变化的，已同步 `docs/` 下相关专题文档
- [ ] 已检查 `docs/release-checklist.md` 中受影响的项目

## 安全 / 隐私边界

- [ ] 未引入敏感信息（API Key、代理 Token、ngrok Token、GitHub Token）到日志、导出、文档示例
- [ ] 未削弱主进程 / preload / renderer 的 IPC 边界、CSP、SSRF 防护
- [ ] 未引入隐藏窗口、绕过监控、自动提交、自动点击等违反 SECURITY.md 边界的能力

## 补充说明

<!-- 其他上下文信息、设计决策、相关 issue 链接等 -->
