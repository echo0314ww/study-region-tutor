# 测试指南

本指南说明改动 Study Region Tutor 前应测试什么，以及新增测试应放在何处。

## 测试分层

| 层级 | 范围 | 示例 |
| --- | --- | --- |
| 共享纯逻辑 | 不依赖 Electron 的确定性函数 | validators、提示词构造器、API 协议工具、导出构造器 |
| 渲染层工具 | 本地存储、设置归一化、i18n、几何计算、UI 安全工具 | `uiUtils`、`guides`、答案格式化 |
| 主进程服务 | API 客户端、OCR 调度、截图、诊断 | 使用 mock 或小型 fixture，不依赖真实 API Key |
| 代理服务 | 运行时环境变量加载、请求校验、上游映射 | 使用伪造上游响应和占位 Token |
| UI 行为 | 组件状态、键盘可达性、复制 / 导出流程 | 优先用聚焦的组件测试，浏览器行为相关时再用 Playwright |

## 必跑检查

先跑聚焦命令，再跑总闸门：

```bash
npm run typecheck
npm run lint
npm run test
npm run docs:check
npm run security:check
```

涉及渲染层、preload、主进程、打包或依赖改动时，再跑：

```bash
npm run build:check
```

涉及代理改动时，再跑：

```bash
npm run proxy:check
npm run syntax:check
```

## 测试数据规则

- 只使用占位 API Key 和 Token。
- 测试中不读取 `.env.local`。
- 不对真实截图或用户学习记录做快照。
- 除非测试对象是图像行为，否则 fixture 应保持小型且为文本。
- 测试导出内容时，断言 API Key、代理 Token、代理 URL 和截图不被泄漏（除非功能明确文档化要保留）。

## 组件 / Hook 测试

组件和 Hook 测试与其他测试一起放在 `tests/`，使用 `.test.tsx` 扩展名。它们以 per-file 配置 `// @vitest-environment happy-dom` 运行在 happy-dom 环境，并共享 `tests/setup.ts` 中标记 React act 环境的全局标志。

Hook 测试模板（无需 testing-library）：

```tsx
// @vitest-environment happy-dom
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useToast } from '../src/renderer/src/hooks/useToast';

function renderHook() {
  const ref: { current: ReturnType<typeof useToast> | null } = { current: null };
  function Harness() {
    const value = useToast();
    useEffect(() => { ref.current = value; });
    ref.current = value;
    return null;
  }
  act(() => { root.render(<Harness />); });
  return ref;
}
```

组件测试模板（直接断言 DOM）：

```tsx
act(() => { root.render(<LocaleContext.Provider value="en"><FollowUpBar .../></LocaleContext.Provider>); });
const textarea = container.querySelector('textarea')!;
act(() => {
  textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
});
expect(onSend).toHaveBeenCalled();
```

注意：

- 在 `afterEach` 中调用 `vi.clearAllTimers()`（不是 `runOnlyPendingTimers`），避免 unmount 后还触发已排队的状态更新。
- 把 render、fake-timer 推进和事件派发都包在 `act(...)` 内。
- 不要引入 `@testing-library/*`，除非未来确实需要其查询 / 事件辅助；上面的轻量模式可以维持较小的依赖预算。

## 当前优先补齐的覆盖缺口

- 设置向导和首次配置流程的顺序行为。
- 代理模式下的 Prompt eval 请求设置。
- 设置面板键盘焦点和 Tab 顺序。
- 答案复制 fallback 与 toast 反馈。
- 含 mock worker 和 mock 图像输入的 OCR fallback 流程。
- 针对伪造上游的代理路由。
- 懒加载的结果 / 设置 / 向导面板的更多组件级 UI smoke 测试（happy-dom 基础已就绪，后续逐步扩展）。
