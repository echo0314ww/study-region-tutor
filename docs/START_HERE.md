# 接手指南

新对话、新维护者或新 AI 助手接手 Study Region Tutor 时的唯一入口。先读这份文档，再按任务类型跳转到对应资料。

## 5 分钟接手顺序

1. 运行 `git status --short --branch`，确认工作区已有改动；不要回滚不是自己写的改动。
2. 阅读 `PROJECT_CONTEXT.md`，恢复当前版本、未发布改动、已完成能力和最近风险。
3. 阅读 `docs/architecture.md`，确认模块边界、IPC 边界、隐私与安全约定。
4. 按下方"任务到文档映射"读对应专题文档。
5. 查看最近一份 `docs/dev-log/YYYY-MM-DD.md`，了解最近一次实施背景。
6. 改动完成后运行 `npm run validate`（typecheck + lint + 测试 + 文档/安全/语法检查）。

Windows PowerShell 查看中文文档遇到乱码时优先用：

```powershell
powershell -ExecutionPolicy Bypass -File scripts/read-utf8.ps1 docs/START_HERE.md
```

## 项目当前能力

- Electron + React + TypeScript 桌面应用，支持框选屏幕区域、截图、识别题目并生成学习性讲解。
- 默认直接发送图片给第三方 API；图片接口失败时退回本地 OCR，并展示可编辑 OCR 结果确认页。
- 两种 API 连接模式：本地直连 和 代理服务（用户端只需要代理 Token，第三方 API Key 留在代理服务端）。
- 三类 provider 协议：OpenAI-compatible（Chat Completions / Responses）、Gemini 原生、Anthropic 原生。
- 多 provider、模型列表刷新、按 provider / model 动态显示思考程度。
- 首次配置向导、整体功能向导、本版本新增向导、历史版本向导回顾、公告系统（版本公告 + 私人公告）。
- 学习库 / 错题本：待复习 / 错题筛选、复习反馈四档、结构化知识点归类、Markdown / Anki CSV / Obsidian 批量导出、JSON 备份与导入。
- 暗色模式、中英文 i18n、错题统计仪表盘（学科雷达图 + 知识点 / 易错点柱形图）。
- 发布统一走 GitHub Actions：推送 `vX.Y.Z` tag 触发 `.github/workflows/release-windows.yml`。

## 硬性约束

- 不读取、提交或复制 `.env.local`、API Key、代理 Token、ngrok Token、GitHub token。
- 不实现隐藏窗口、绕过监控、自动提交答案、自动点击网页或规避检测等考试作弊能力。
- 默认提示词和产品行为必须面向学习讲解；遇到正式考试、竞赛、测验或受限制平台只给学习性讲解和建议。
- API Key 只在主进程或代理服务端读取，不进入渲染层 `localStorage`、导出文件、诊断报告或公告。
- 发布只走 GitHub Actions：推送 `vX.Y.Z` tag 触发；不在本机手动发布 GitHub Release。
- 每次版本发布前确认"本版本新增向导"、"历史版本向导回顾"、"整体功能向导"是否需要更新；旧版本新增向导条目不得删除。
- GitHub Actions 用仓库自带 `GITHUB_TOKEN`，不需要 Personal Access Token。

## 任务到文档映射

| 任务类型 | 必读文档 | 常见同步项 |
| --- | --- | --- |
| 普通使用、快速运行 | `README.md` | 无 |
| UI、截图、OCR、追问、设置页 | `docs/architecture.md`、`PROJECT_CONTEXT.md` | `README.md`、`CHANGELOG.md`、`RELEASE_NOTES.md`、`src/renderer/src/guides.ts` |
| 代理、ngrok、Token、限流 | `docs/proxy.md`、`docs/provider-config.md` | `.env.example`、`docs/architecture.md`、`docs/release-checklist.md` |
| Provider 协议或模型参数 | `docs/provider-config.md`、`docs/architecture.md` | `src/shared/apiProtocol.mjs`、`src/shared/providerBodies.mjs`、`src/shared/reasoning.ts`、相关测试 |
| 公告或版本公告 | `docs/announcements.md` | `announcements/releases.json`、`RELEASE_NOTES.md` |
| 发布版本 | `docs/release.md`、`docs/release-checklist.md` | `package.json`、`package-lock.json`、`CHANGELOG.md`、`RELEASE_NOTES.md`、`announcements/releases.json`、`PROJECT_CONTEXT.md` |
| 测试、覆盖率或 CI | `docs/testing.md`、`.github/workflows/ci.yml` | `vitest.config.ts`、`tests/`、`docs/release-checklist.md` |
| 本地运行或用户排障 | `docs/troubleshooting.md`、`docs/proxy.md` | `README.md`、`docs/provider-config.md` |
| 安全边界或敏感信息 | `SECURITY.md`、`docs/architecture.md` | `scripts/check-security-boundaries.mjs`、`docs/decisions/` |
| 文档体系或协作规范 | `docs/documentation-policy.md`、`CONTRIBUTING.md` | `scripts/check-docs.mjs`、`docs/templates/` |
| 架构决策 | `docs/decisions/` | `docs/architecture.md`、`PROJECT_CONTEXT.md` |
| i18n、国际化、字典维护 | `docs/i18n.md` | `src/renderer/src/i18n/`、`src/main/progressMessages.ts` |

## 文档更新矩阵速查

完整规则见 `docs/documentation-policy.md`。常用对应关系：

- 用户使用、配置、排障、代理、ngrok、公告、发布方式变化 → `README.md`。
- 功能、修复、内部维护变化 → `CHANGELOG.md` 的 `Unreleased`。
- 普通用户需要知道的变化 → `RELEASE_NOTES.md` 的 `Unreleased`。
- 新对话必须知道的状态、约定、未发布改动 → `PROJECT_CONTEXT.md`。
- 架构边界、目录职责、IPC 或核心流程变化 → `docs/architecture.md`。
- 发布流程或验证命令变化 → `docs/release-checklist.md`、`docs/release.md`。
- 代理、ngrok、Token 或限流变化 → `docs/proxy.md`、`.env.example`。
- Provider 协议、模型列表或思考程度变化 → `docs/provider-config.md`、`docs/architecture.md`。
- 公告格式或公告展示变化 → `docs/announcements.md` 及相关公告文件。
- 用户可见 UI 入口或迁移提示 → `src/renderer/src/guides.ts`（本版本新增向导）、`tests/guides.test.ts`。
- 重要实施过程、设计取舍或排障记录 → `docs/dev-log/YYYY-MM-DD.md`。
- 长期架构 / 安全 / 流程取舍 → `docs/decisions/`（ADR）。

改动完成后至少运行 `npm run docs:check` 校验。

## 开发原则

- 先按现有目录职责找代码，不随意新建平行结构。
- 保持 `.editorconfig` 和 `.gitattributes` 的编码、缩进和换行符约定，避免跨环境产生无意义 diff。
- 涉及主进程能力时，保持 `src/shared/ipc.ts`、`src/preload/index.ts`、主进程 handler 和渲染层调用同步。
- 涉及用户可见功能时，同步考虑设置页、一键诊断、错误提示、导出内容和文档说明。
- 涉及代理服务时，保持 Token 脱敏、API Key 不下发、公开接口不需要 Token、API 代理接口需要 Token。
- 涉及 API 服务商时，注意 `AI_API_TYPE` / `AI_PROVIDER_<ID>_API_TYPE` 的协议分支：`openai-compatible` 走 Chat Completions 或 Responses，`gemini` 和 `anthropic` 走原生格式。
- 涉及 API 请求 body shape 时，优先修改 `src/shared/providerBodies.mjs`（主进程与代理服务共用）。
- 涉及思考程度时，先看 `src/shared/reasoning.ts`，按服务商 / 模型归一化。
- 涉及前端设置持久化时，只把非敏感设置写入渲染层 `localStorage`；API Key 和代理 Token 不得进入普通 `localStorage`。
- 涉及长期流程、边界或取舍时，新增或更新 `docs/decisions/` 中的 ADR，不要只留在聊天记录里。

## 发布前确认清单

- `package.json` 和 `package-lock.json` 版本一致。
- `CHANGELOG.md`、`RELEASE_NOTES.md`、`PROJECT_CONTEXT.md` 已更新到当前版本或 Unreleased 状态。
- `announcements/releases.json` 中有 `release-vX.Y.Z` 并放入展示列表。
- 已检查"本版本新增向导"、"历史版本向导回顾"、"整体功能向导"是否需要更新；不需要时在实施记录或提交说明中写明原因。
- `npm run docs:check`、`npm run security:check`、`npm run validate` 通过。

GitHub Actions 发布成功后，再在本机运行 `npm run dist` 同步本地 `release/`。

## 常用命令

```bash
npm run dev          # Electron 开发模式 + HMR
npm run typecheck    # tsc --noEmit
npm run lint         # ESLint
npm run test         # Vitest 单元 / 组件测试
npm run docs:check   # 文档、向导、版本公告完整性
npm run security:check
npm run syntax:check # 非 TS 脚本与共享 .mjs 语法
npm run validate     # 上述六项串联（PR 闸门）
npm run build:check  # 生产构建 + bundle 预算
npm run validate:full # validate + build:check
```

Windows 环境下 `npm run test` / `npm run build` 偶尔出现 esbuild `spawn EPERM`，提升权限重跑即可。
