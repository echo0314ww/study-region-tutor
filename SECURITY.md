# 安全策略

Study Region Tutor 是一个本地优先的学习工具。安全目标是把 API Key、代理 Token、导出的学习数据和截图保持在预期的信任边界内。

## 支持版本

安全修复面向当前 `main` 分支和最新发布版本。更早的发布版本只在同一问题影响无法升级的用户时才会获得修复。

## 漏洞报告

如条件允许，请通过 GitHub Security Advisories 报告安全问题；否则在提交公开 Issue 前先通过维护者私有渠道沟通。

报告中请包含：

- 一段简短的影响描述。
- 受影响的版本或 commit。
- 使用占位凭据可复现的步骤。
- 是否会导致 API Key、代理 Token、截图、导出的学习数据或本地文件泄漏。

请勿在报告中包含真实的 API Key、代理 Token、ngrok Token、GitHub Token、私人截图或生产日志。

## 敏感数据边界

- API Key 只在 Electron 主进程或代理服务端读取。
- 代理 Token 不写入渲染层 `localStorage`。
- 导出的 Markdown、学习库备份、诊断报告、公告和文档不得包含真实密钥。
- 渲染层只能持久化非敏感偏好：语言、主题、模型名、provider id、OCR 设置、提示词模板 id、快捷键绑定、代理 URL。
- 截图只在用户确认选区后裁剪。应用不得在用户未操作时捕获或上传整个屏幕。

## 安全检查

修改 API 调用、代理代码、持久化、导出、诊断或 BrowserWindow 选项相关代码前，先运行：

```bash
npm run security:check
npm run docs:check
npm run test
```

涉及渲染层、preload 或主进程代码改动时还需运行 `npm run build`。

## 范围外

不要请求或新增隐藏应用窗口、绕过监考或监控、自动提交答案、自动点击网页或其他帮助用户规避考试限制的功能。
