# 0008 渲染层 UI 组件分层

## 状态

已采纳

## 背景

ADR-0005 把 `App.tsx` 的业务逻辑拆到了 7 个自定义 Hook，主文件回归到布局编排。但 `App.tsx` 编排的两个最大组件 `SettingsPanel.tsx`（999 行）和 `HistoryPanel.tsx`（570 行）依然在单文件内承载多个职责，修改一个 Section 容易意外影响其它 Section，也难以独立单测。

随着学习库筛选、自动更新 i18n、错误回退、新代理边界控制等功能落地，单文件继续膨胀的趋势明显。

## 决策

把 `SettingsPanel.tsx` 和 `HistoryPanel.tsx` 拆分为单一职责的子组件，文件位于 `src/renderer/src/components/`：

`SettingsPanel.tsx` 子组件：

| 子组件 | 职责 |
| --- | --- |
| `ApiConnectionSection` | API 连接模式、代理 Token、Provider/Model/Reasoning 选择，含 direct-setup 引导 |
| `ProxyAdvancedSection` | 代理高级视图：自定义代理 URL、连接测试、恢复默认 |
| `InputModeSection` | 输入方式、OCR 语言、数学模式、OCR 预处理 |
| `AppearanceSection` | 语言、主题、字体缩放、reasoningOnly 切换 |
| `UpdateBox` | 自动更新状态卡片（messageKey 优先，message 回退） |
| `DiagnosticsBox` | 一键诊断（快速 / 深度）+ 报告 |
| `ShortcutSettingsBox` | 快捷键启停 + 键盘捕获 + 冲突高亮 |
| `ToolsTab` | Eval / 模板 / Provider 生成器 / 代理管理 四个内嵌工具的切换 |

`HistoryPanel.tsx` 子组件：

| 子组件 | 职责 |
| --- | --- |
| `HistoryStats` | 六项统计 badge |
| `HistoryDashboardCards` | 5 张内嵌仪表盘小卡片，与 `DashboardPanel` 雷达图区分 |
| `HistoryFilters` | 搜索 + 学科 / 状态 / 难度 / 日期范围 / 收藏 / 待复习 / 错题筛选 |
| `HistoryBackupBar` | Markdown / Anki / Obsidian 导出 + JSON 备份导入导出 + 合并策略 |
| `HistoryItemCard` | 单条学习记录：标题、复习反馈、可编辑字段、元数据条 |

还新增 `ErrorBoundary` 包裹整个 `App` 渲染树。

## 拆分原则

- **状态上提**：子组件不维护与父级共享的状态，只接收 props 和回调。父级（或父级 Hook）保留单一数据源。
- **本地化自管理**：每个子组件自己 `const { t } = useTranslation()`；不让父级把 i18n 字符串当 prop 传。
- **prop 表面克制**：避免"对象包装多个相关字段"的传参方式（如把整个 settings 传下去再让子组件挑选），但 `settings` 这类已成型的全局状态除外，因为它的 shape 是公共契约。
- **保留 lazy boundary**：`SettingsPanel` 用 `lazy(() => import(...))` 加载的子面板，在被进一步拆出去时也保留 lazy 入口（例如 `ToolsTab` 把 `EvalPanel` / `PromptTemplatePanel` 等再次 lazy 加载）。

## 影响

- `SettingsPanel.tsx`：999 → ~505 行（**-49%**）。
- `HistoryPanel.tsx`：570 → ~326 行（**-43%**）。
- 13 个新文件（每个 < 200 行）+ `ErrorBoundary`；总行数略有增加，但单文件复杂度大幅下降。
- 每个子组件都有独立 Vitest 测试（`tests/<ComponentName>.test.tsx`），用 `react-dom/client` + `act()` + happy-dom 环境，**不引入** `@testing-library/react`。
- 新增 UI 功能时容易决定改哪个子组件；修改子组件不再需要重新理解整个 1000 行面板。
- 重型子组件保持原有 `Suspense` 懒加载边界，首屏 renderer bundle 体积没有回归。

## 不采用的方案

- **改用 RTL（`@testing-library/react`）**：会增加 ~30 KB 测试态依赖和一定学习成本。现有 `act()` + 原生 value setter + `focusout` 事件已经覆盖了"渲染、改值、点击"三类场景，暂时没有必要。
- **把 UI 子组件再切到 `src/renderer/src/components/settings/` 或 `components/history/` 子目录**：当前 `components/` 下文件数还在 30 出头，独立目录的导入路径变长，没有解决实际问题。等子组件超过 50 个时再评估。
- **整面板拆成独立 lazy bundle（每个 Section 一个 chunk）**：每个 Section 一次性渲染（无单独路由），多 chunk 反而增加加载次数。保留 `SettingsPanel` 本身的 lazy 边界即可。
