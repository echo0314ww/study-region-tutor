# Project Context

这个文档用于新对话快速恢复当前项目状态。完整文档入口见 `docs/START_HERE.md`。

## 当前版本

- 当前版本：`2.0.0`。
- GitHub 仓库：`echo0314ww/study-region-tutor`。
- 最近发布提交：准备 `Release v2.0.0`。
- 当前 Unreleased 改动：暂无。
- 最近发布 v2.0.0 归档内容：
  - 修复设置向导自动弹出重复判断、Prompt Eval 代理透传、i18n 重复占位符、对话复制反馈和设置面板焦点陷阱；补充复习反馈"很熟练"入口、UI 细节、重型面板按需加载、renderer bundle 预算检查、CSP 收紧、离线 OCR 语言数据资源路径、测试/安全/排障文档和 Issue 模板。
  - 开发与 CI 基线提升到 Node.js `>=22.12.0`，升级 Electron / electron-builder / electron-vite / Vite / Vitest / happy-dom 依赖栈，消除发布前高危依赖审计阻断。
  - 完成代码审查 Top 11 渲染层 bug 修复：`readLocalStorageValue` null 语义、`useToast` 计时器 / ID 隔离、`useApiSettings` localStorage debounce、`useStudyLibrary` 取消机制、`HistoryPanel` 草稿 debounce/blur 双提交、`App.tsx` effect 依赖、`useTranslation` t 引用 memo、动画延迟上限、`DashboardPanel` 雷达图 i18n、`HistoryPanel` 日期 locale 化、`useCaptureFlow` 回调引用稳定。
  - 加固代理服务：新增 `TUTOR_PROXY_BIND_HOST` / `TUTOR_PROXY_HIDE_HEALTH_DETAILS` / `TUTOR_PROXY_ACCESS_LOG`，`/models` 添加输入校验，`/health` 在敏感模式下隐藏 token / provider / serviceUrls；将 helper 抽到 `server/proxy-helpers.mjs` 可测。
  - 通过 `[E:proxy/token-invalid]` 哨兵标记取代旧中文消息字符串作为跨 IPC 失效判定，兼容旧渠道。
  - Auto-updater 在 `UpdateStatusEvent` 中携带 `messageKey` / `messageParams`，渲染层 `UpdateBox` 优先翻译。
  - 主进程进度文本 i18n：`src/main/progressMessages.ts` 维护 28 个进度 key 的中英文版本，`createProgressEmitter` 按 `settings.language` 渲染；渲染层 `## 失败原因` 也走 i18n。英文模式下结果面板"处理过程 / 讲解结果"区域不再夹杂中文。
  - 学习库筛选新增难度和按更新日期范围（含上下限）过滤。
  - 结果面板追问框支持 `Ctrl/Cmd+Enter` 发送 + 输入提示。
  - 新增 `ErrorBoundary` 包裹 `App`，渲染异常落入本地化恢复卡片，不再白屏。
  - 答案渲染 `sanitizeKatexHtml` 改为 DOMParser 遍历清理。
  - SettingsPanel 999 → 505 行，拆出 `ApiConnectionSection`、`ProxyAdvancedSection`、`InputModeSection`、`AppearanceSection`、`UpdateBox`、`DiagnosticsBox`、`ShortcutSettingsBox`、`ToolsTab`；HistoryPanel 570 → 326 行，拆出 `HistoryStats`、`HistoryDashboardCards`、`HistoryFilters`、`HistoryBackupBar`、`HistoryItemCard`。架构决策见 `docs/decisions/0008-ui-component-decomposition.md`。
  - electron-builder 增加 mac dmg (x64+arm64) + linux AppImage 目标，配套 `dist:mac` / `dist:linux` 和 `validate:full` 脚本。
  - 全部 GitHub Actions（checkout、setup-node、dependency-review-action、codeql-action/*、gitleaks-action）pin 到完整 commit SHA。
  - 测试基建：引入 `happy-dom@^15`（仅 devDep）+ `tests/setup.ts` 标记 React act 环境；375 个 Vitest 测试覆盖（含 ~115 个组件 / hook 测试 + 29 个 openaiClient 提取器测试 + 10 个 adapter dispatch 测试 + 12 个 providerBodies 测试 + 4 个 LazyMount 测试），不引入 `@testing-library/react`。八个 renderer hook 全部已有单测。
  - 主进程 `openaiClient.ts` 完成 Provider Adapter 统一抽离（1744 → 1557 行，-11%）：12 个几乎相同的 `explainWith*` / `askFollowUpWith*History` wrapper 收敛为 4 个 `ProviderAdapter` 对象（responses / chat / gemini / anthropic）+ 单一 `callViaAdapter` 调用链；`selectAdapter(config)` 按 `apiProviderType` + `apiMode` dispatch。架构决策见 `docs/decisions/0009-provider-adapter-unification.md`。
  - 跨进程共享 provider body 构造：新增 `src/shared/providerBodies.mjs`（10 个中性 body shape 构造器：Responses image/text/followup、Chat image/text、Gemini image/text、Anthropic image/text + `imageDataFromDataUrl`），主进程 adapter 与代理服务 `server/proxy-server.mjs` 的 `buildExplainBody` / `buildFollowUpBody` 都改为调用同一份构造器再分别套各自的 reasoning 包装。
  - `HistoryPanel` 大列表视口懒挂载：新增 `LazyMount` 组件 + `HistoryItemCard` `React.memo`；前 12 条立即渲染，第 13 条起 `IntersectionObserver` 在接近视口 400px 时挂载真实卡片，挂载后保留编辑态；IntersectionObserver 不可用时退化为立即挂载。
  - 文档体系本土化与瘦身（Round 17）：删除冗余的 `docs/codex-handoff.md`（内容并入 `docs/START_HERE.md`）和 `docs/proxy-config.example.env`（与 `.env.example` 重复）；`SECURITY.md`、`SUPPORT.md`、`docs/testing.md`、`docs/i18n.md`、`docs/troubleshooting.md`、`docs/announcements.md`、`docs/provider-config.md`、`docs/proxy.md`、`docs/release.md`、`docs/release-checklist.md`、`docs/decisions/0001-0004` / `0006` / `0007`、`CLAUDE.md`、`CODE_OF_CONDUCT.md` 全部统一为中文；同步移除 `scripts/check-docs.mjs`、`docs/architecture.md`、`docs/documentation-policy.md`、`docs/release-checklist.md`、`PROJECT_CONTEXT.md`、`README.md` 中对已删文档的引用。根目录瘦身：`open-dev-tabs.bat` 从根目录迁到 `scripts/`，删除根目录 5 MB+ 的 `chi_sim.traineddata` / `eng.traineddata`（与 `resources/tessdata/` 重复且已 gitignore）。
  - 详细实施记录见 `docs/dev-log/2026-05-19.md`。

## 项目定位

- 项目名：Study Region Tutor。
- 技术栈：Electron + React + TypeScript。
- 用途：学习辅助工具，支持框选屏幕区域、截图、识别题目并给出学习性讲解。
- 安全边界：不要实现隐藏窗口、绕过监控、自动提交答案、自动点击网页、规避检测等考试作弊能力。
- 默认提示词应强调“思路、步骤、关键概念”；遇到正式考试、竞赛、测验或受限制平台时，只给学习性讲解和建议。

## 已完成能力

- 拖拽截图，框选后先确认，确认后才裁剪并发送识别。
- 跨显示器框选会按显示器裁剪并合成完整 PNG。
- 默认直接发送图片；图片接口失败时退回本地 OCR，并先展示可编辑 OCR 结果确认页。
- OCR worker 按语言复用并在空闲后释放。
- OCR 支持自动增强、不增强、对比度、二值化和多路增强预处理模式。
- 本题追问使用内存会话，不重新发送原始截图。
- 结果面板支持复制答案和导出答案，默认不包含截图或敏感配置。
- 结果面板支持对当前题标记复习反馈，学习库会记录复习次数、答对/答错次数、下次复习时间、难度和易错原因。
- 设置页支持一键诊断、整体功能向导、本版本新增向导和历史版本向导回顾。
- 设置页支持首次配置向导、代理管理面板、快捷键自定义、学习库/错题本、Provider 配置生成器、Prompt 模板和模型/Prompt 评测。
- 学习库支持待处理/复习、错题筛选、结构化知识点/题型/难度/关键点/易错点归类，以及 Markdown、Anki CSV、Obsidian 当前筛选结果批量导出。
- 一键诊断支持快速诊断和会实际请求文本讲解接口的深度测试。
- 一键诊断和发布流程包含安全边界检查；`npm run security:check` 会检查持久化白名单、BrowserWindow 安全选项和导出隐私提示。
- 答案渲染会转义普通 HTML 文本，KaTeX 渲染不信任公式源码中的危险链接协议，也不会保留辅助 annotation 中的原始 TeX。
- 非敏感设置会保存到渲染层版本化 `localStorage`；API Key 和代理 Token 不进入普通 `localStorage`。
- 支持本地直连和代理服务。
- 支持 OpenAI-compatible、Gemini 原生和 Anthropic 原生 provider。
- 支持多 provider、模型列表刷新、按 provider/model 动态显示思考程度。
- 代理服务支持多 Token、限流、配置热更新、端口热切换和 ngrok 健康检查。
- 公告系统支持版本更新公告、私人公告和按分类分组，公告不会自动弹出。
- Renderer CSP 限制 `connect-src` 为自身、localhost/127.0.0.1 和本地 dev WebSocket；BrowserWindow 保持 `contextIsolation: true`、`sandbox: true`、`nodeIntegration: false`、`webSecurity: true`。
- 支持暗色模式（亮色、暗色、跟随系统）；CSS 全面使用语义化变量，`[data-theme="dark"]` 覆写暗色值。
- 已建立中英文 i18n 基础设施；核心操作界面、提示和状态文案已接入翻译系统，App/hooks 可通过 `translateMessage` 使用翻译文本；历史版本向导内容仍按中文源维护。
- App.tsx 通过 7 个自定义 Hook 拆分（useApiSettings、useExplainSession、useStudyLibrary、useCaptureFlow、useGuides、useDiagnostics、useConfirmDialog），主文件仅保留布局编排。
- SettingsPanel 与 HistoryPanel 进一步拆为单一职责子组件（ApiConnectionSection、ProxyAdvancedSection、InputModeSection、AppearanceSection、UpdateBox、DiagnosticsBox、ShortcutSettingsBox、ToolsTab；HistoryStats、HistoryDashboardCards、HistoryFilters、HistoryBackupBar、HistoryItemCard）；ErrorBoundary 包裹整个 App 渲染树。子组件全部通过 i18n 翻译，并在 Vitest + happy-dom 下独立测试。
- 错题统计仪表盘展示学科雷达图、知识点/易错点柱形图和统计卡片（纯 CSS + SVG 实现）。
- 学习数据支持 JSON 备份导出和导入，导入时可选择替换、合并优先导入或合并优先本地三种策略。
- 无障碍：焦点陷阱（公告/向导/配置向导面板）、`:focus-visible` 轮廓、`prefers-reduced-motion` 禁用动画、危险操作按钮样式区分。
- SSRF 防护覆盖 IPv6 保留地址；代理上游请求有 120 秒超时；proxyClient 有 30 秒默认超时。
- 提取 `apiShared.ts` 消除 openaiClient/proxyClient 元数据解析和上下文截断重复代码。

## 当前文档体系

- `docs/START_HERE.md`：新对话、新维护者或新 AI 助手接手项目的唯一入口（启动顺序、硬性约束、任务到文档映射）。
- `README.md`：快速使用、基础配置、验证和文档入口。
- `docs/architecture.md`：架构边界、模块职责、IPC、隐私与安全约定。
- `docs/documentation-policy.md`：文档更新矩阵和版本材料分工。
- `docs/release.md`：正式发布流程。
- `docs/release-checklist.md`：功能完成和发布前检查清单。
- `docs/proxy.md`：代理、ngrok、Token、限流和排障。
- `docs/provider-config.md`：第三方 provider 协议配置。
- `docs/announcements.md`：公告格式和版本公告规范。
- `docs/decisions/`：架构和流程决策记录。
- `docs/templates/`：dev-log、发布检查、ADR 和用户可见变化模板。
- `docs/dev-log/YYYY-MM-DD.md`：重要实施过程记录。

## 硬性约束

- 不读取、提交或复制 `.env.local`、API Key、代理 Token、ngrok Token、GitHub token。
- API Key 只在主进程或代理服务端读取和使用。
- 代理 Token 可保存在主进程安全存储路径，但不能进入普通前端存储。
- 诊断报告、导出 Markdown、公告和日志不得输出敏感明文。
- 涉及用户可见变化时，必须检查 `src/renderer/src/guides.ts`：本版本新增向导、历史版本向导回顾、整体功能向导。
- 已发布版本的新增向导条目继续保留，不要删除。
- 当前 Unreleased 用户可见变化不写入已发布版本向导；正式发布归档时再统一判断并补齐 `src/renderer/src/guides.ts`。
- 测试策略、排障手册和安全披露分别维护在 `docs/testing.md`、`docs/troubleshooting.md`、`SECURITY.md`；修改相关流程时需要同步这些入口。
- 发布统一走 GitHub Actions，不在本机手动发布 GitHub Release。
- 发布工作流路径：`.github/workflows/release-windows.yml`。
- Windows 发布工作流不保留手动发布入口，并会校验 tag；只有 `vX.Y.Z` 格式继续执行正式发布。
- GitHub Actions 使用仓库自带 `GITHUB_TOKEN`；不需要 Personal Access Token。
- GitHub Actions 发布成功后，本机再运行 `npm run dist` 同步 `release/`。

## 发布流程摘要

发布前更新：

- `package.json`
- `package-lock.json`
- `CHANGELOG.md`
- `RELEASE_NOTES.md`
- `announcements/releases.json`
- `PROJECT_CONTEXT.md`
- 必要时更新 `src/renderer/src/guides.ts` 和 `tests/guides.test.ts`

验证：

```bash
npm run docs:check
npm run typecheck
npm run lint
npm run test
npm run build:check
npm run security:check
npm run syntax:check
```

发布：

```bash
git add -A
git commit -m "Release vX.Y.Z"
git tag -a vX.Y.Z -m "vX.Y.Z"
git push origin main vX.Y.Z
```

发布后运行：

```bash
npm run dist
```

并确认 `release/latest.yml` 指向当前版本。

## 新任务起步命令

```bash
git status --short --branch
npm run docs:check
npm run typecheck
npm run lint
```

当前 Windows Codex 环境中，`npm run test`、`npm run build`、`npm run dist` 偶尔会因为 esbuild `spawn EPERM` 失败；提升权限重跑通常可以通过。

## 最近注意事项

- 文档体系正在从“大 README + 长 PROJECT_CONTEXT”迁移为“START_HERE + 专题文档 + 自动校验”。
- README 应保持快速入口，不再承载完整代理、公告和发布手册。
- PROJECT_CONTEXT 应保持当前状态卡片，不再积累完整历史 changelog。
- 长期有效的流程和约束应沉淀到 `docs/` 专题文档或 `docs/decisions/`。
