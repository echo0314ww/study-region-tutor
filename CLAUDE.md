# CLAUDE.md

本文件为 Claude Code 会话提供在本仓库高效工作所需的最少上下文。更深入的上下文见 `PROJECT_CONTEXT.md` 和 `docs/START_HERE.md`。

## 项目概况

- **名称：** Study Region Tutor。
- **类型：** Electron + React + TypeScript 桌面应用。
- **目的：** 类导师的学习辅助工具，框选屏幕区域、识别题目并通过直连或代理 API 给出讲解。
- **当前版本：** 见 `package.json` 的 `version`。
- **硬性范围边界：** 项目永远不实现作弊能力（隐藏窗口、绕过监控、自动提交、点击 Bot）。所有讲解必须面向学习。

## 工作目录结构

```
src/
├── main/          # Electron 主进程：env、IPC、OCR worker、OpenAI/Gemini/Anthropic 客户端
├── preload/       # Context bridge——保持 API 表面最小化
├── renderer/src/  # React 应用（App.tsx 编排 Hook；组件在 components/）
│   ├── components/  # SettingsPanel 与 HistoryPanel 已按单一职责拆分为
│   │                # 子组件（UpdateBox、DiagnosticsBox、ShortcutSettingsBox、
│   │                # ApiConnectionSection、ProxyAdvancedSection、InputModeSection、
│   │                # AppearanceSection、ToolsTab；HistoryStats、HistoryDashboardCards、
│   │                # HistoryFilters、HistoryBackupBar、HistoryItemCard）。
│   │                # ErrorBoundary 包裹 <App />。详见 docs/decisions/0008-*.md。
│   ├── hooks/     # useApiSettings、useExplainSession、useStudyLibrary、useCaptureFlow ...
│   └── i18n/      # types.ts、zh-CN.ts、en.ts——保持 MessageKey 契约同步
└── shared/        # 主进程与渲染层共享的 types + IPC 契约 + validators
server/            # 独立 Node 代理（proxy-server.mjs）——env 驱动、无数据库。
                   # 纯辅助函数放在 proxy-helpers.mjs 供 vitest import。
scripts/           # 安全 / 文档 / 语法 / bundle 检查脚本，由 `npm run validate` 调用
tests/             # Vitest 测试——安全边界、validators、组件 / Hook
                   # 在 `happy-dom` 环境下（.test.tsx 文件；详见 docs/testing.md）。
```

## 常用命令

- `npm run dev` — 启动 Electron 开发模式 + HMR。
- `npm run typecheck` — TypeScript 严格检查。
- `npm run lint` — ESLint。
- `npm run test` — vitest run。
- `npm run validate` — typecheck + lint + 测试 + 文档 + 安全 + 语法检查（PR 闸门）。
- `npm run validate:full` — `validate` + `build:check`（确保 bundle 干净构建）。
- `npm run build:check` — 生产构建 + bundle 预算检查。
- `npm run proxy:dev` — 本地运行代理服务。

## 关键不变量——不要破坏

1. **Electron 安全：** `contextIsolation: true`、`sandbox: true`、`nodeIntegration: false`、`webSecurity: true`。CSP 把 `connect-src` 锁到 self / 回环。渲染层不直接接触 Node API。
2. **密钥隔离：** API Key 和代理 Token 不进入 `localStorage`。持久化的设置 key 在 `uiUtils.ts` 的 `PERSISTED_SETTING_KEYS` 白名单内；密钥被显式排除。
3. **IPC 校验：** 来自渲染层的 IPC payload 在主进程处理前必须经过 `src/shared/validators.ts` 校验。
4. **SSRF 保护：** 出站 URL 走 SSRF 白名单；回环仅在开发模式允许。
5. **i18n 契约：** `src/renderer/src/i18n/types.ts` 定义 `Messages`。`zh-CN.ts` 和 `en.ts` 必须实现每个 key。UI 字符串走 `t()` / `translateMessage`——不新增硬编码中文字面量。
6. **不允许的作弊功能：** 隐藏窗口、反检测、自动提交、点击 Bot、屏幕覆盖隐藏均不在范围内。

## 约定

- **导入：** 通过工作区结构使用绝对路径；渲染层用相对路径引用 `src/shared/`。
- **Hook：** 应用级状态放在专门 Hook（每个 Hook 一个职责）。跨 Hook 协调在 `App.tsx` 完成。
- **CSS：** 颜色都通过 `:root` / `[data-theme="*"]` 中的 CSS 变量；避免硬编码 `#fff` / `rgba()`——而是新增 `--color-*` 变量。
- **测试：** Vitest，单线程。重点覆盖 validators、安全边界、学习库逻辑和 IPC 契约。组件 / Hook 测试 per-file 使用 `happy-dom`（`// @vitest-environment happy-dom`）——详见 `docs/testing.md` 的轻量 harness 模式。
- **i18n：** 新增 UI 字符串时先把 key 加到 `types.ts`，再分别在 `zh-CN.ts` 和 `en.ts` 加值。跑 `npm run docs:check` 暴露漏译。
- **注释：** 优先让代码自解释。只对非显而易见的*为什么*（约束、 workaround、Bug 上下文）写注释。

## 发布流程

- 在 `package.json` + `CHANGELOG.md` + `RELEASE_NOTES.md` 升版本。
- 打 tag 并推送；`release-windows.yml` 构建并发布 NSIS 到 GitHub Releases。
- 完整清单见 `docs/release-checklist.md`。

## 拿不准时去看

- 架构决策：`docs/architecture.md`。
- provider / 代理细节：`docs/provider-config.md`、`docs/proxy.md`。
- 测试覆盖缺口：`docs/testing.md`。
- 安全边界规则：`scripts/check-security-boundaries.mjs` 为权威。
