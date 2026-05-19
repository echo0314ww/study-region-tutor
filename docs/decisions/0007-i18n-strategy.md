# 0007: i18n 策略 —— 类型化消息字典 + 运行时回退

日期：2025-05-18
状态：已采纳

## 背景

应用提供中文（默认）和英文。具体需求：

- 静态安全：漏 key 或拼错 key 必须在 build 时暴露，而不是用户点到冷门按钮时才发现。
- 轻量：不为单纯字符串查找额外引入运行时依赖；渲染层 bundle 已经做了预算检查。
- 默认仅渲染层：主进程发出的用户可见文本极少（多为已含用户输入文本的错误消息）。
- 易于扩展：贡献者应能在一处新增 key，让类型错误指引他们补齐两种 locale。

`i18next`、`react-intl`、`lingui` 都被拒绝：每个都带几百 KB 运行时和我们用不到的复数化机制（两种语言语法接近，无需 ICU）。

## 决策

使用**类型化消息字典**：

- `src/renderer/src/i18n/types.ts` 声明显式的 `Messages` 接口，列出每个可翻译 key。该接口即契约。
- `zh-CN.ts` 和 `en.ts` 各自 `const zhCN: Messages = { ... }` / `const en: Messages = { ... }`。任一 locale 漏 key，TypeScript 都会让构建失败。
- `index.ts` 暴露 `useTranslation()`（React Hook，结合 `LocaleContext`）和 `translateMessage(locale, key, params)`（非组件场景）。两者都做 `{paramName}` 插值，缺值时先回退到 `zh-CN`，再回退到字面 key。
- `tests/i18n.test.ts` 在运行时补齐：相同 key 集合、无空字符串、同一 key 两 locale 占位符名一致。这能捕获类型系统容忍的边缘情况（值在类型上仍是 `string`，但是空字符串）。

## 备选方案

| 方案 | 拒绝原因 |
| --- | --- |
| `i18next` + `react-i18next` | gzip 后约 80 KB，namespace、复数形式、懒加载——我们都用不到。 |
| `react-intl`（FormatJS） | 体积更大；ICU MessageFormat 对两个不需要复杂复数化的 locale 过度。 |
| `lingui` + macros | build 阶段宏展开增加复杂度；以当前字典规模收益有限。 |
| 字面量 + `Record<string, Record<string, string>>` | 无法在类型层面强制两边 locale 完整；显式 `Messages` 接口对 IDE 自动补全和 rename 重构更有用。 |
| Fluent / `@fluent/bundle` | Mozilla 的语法感知方案适合多语言，但运行时比 Messages 接口节省的开销更重。 |

## 影响

**好处**

- 在 `Messages` 中新增 key 立即让没定义的 locale 报 build 错误。
- 零运行时依赖——整个 i18n 模块约 50 行 TypeScript。
- IDE 重构（rename key）开箱即用，因为 key 是静态类型。
- vitest 守卫补齐类型系统覆盖不到的（空字符串、占位符不一致）。

**代价**

- 复数 / 数字格式化需要手动：调用方自己处理 `count > 1` 分支。当前用例少，可以接受。
- 没有运行时 locale 协商。用户在设置中选两种语言之一就结束。加第三种语言需要更新 `TutorLanguage`、两个 validator 并新增 locale 文件。
- 没有翻译管理工具（Crowdin / Weblate）对接。两种 locale 人工 review 足够；若达到 4 种以上再考虑。

## 后续

- 可选：ESLint 规则标记包含 CJK 或 Latin 单词的 JSX 文本节点，推贡献者改用 `t()`。等硬编码字符串漂移成为 review 成本时再实现。
- 如果加入日语 / 韩语 / 西班牙语，切换到 `lingui`，在不付出运行时代价的前提下用 ICU 复数。
