# 0009 第三方 API Provider 适配器统一

## 状态

已采纳

## 背景

`src/main/openaiClient.ts` 历史上同时支持四种第三方 API 协议：

- OpenAI-compatible Responses API（`apiMode: 'responses'`）
- OpenAI-compatible Chat Completions（`apiMode: 'chat-completions'`）
- Google Gemini 原生 API（`apiProviderType: 'gemini'`）
- Anthropic Claude Messages API（`apiProviderType: 'anthropic'`）

每种协议有三种调用类型（image explain、text explain、follow-up 历史续接），原始实现把四种协议 × 三种调用类型 = 12 个几乎相同形状的 `async function` 摊开写在文件里，再加一层 if/else 分发器（`config.apiProviderType === 'gemini' ? explainWithGemini(...) : config.apiProviderType === 'anthropic' ? explainWithAnthropic(...) : ...`）。每个函数的真正差异只在三处：

1. 请求体 shape（`messages` / `input` / `contents`）
2. reasoning / thinking 包装器（`withReasoning` / `withChatReasoning` / `withGeminiThinking` / `withAnthropicThinking`）
3. 响应提取器（`extractResponsesAnswer` / `extractChatAnswer` / `extractGeminiAnswer` / `extractAnthropicAnswer` 以及对应的 stream-delta 提取器）

控制流（postJson vs postJsonStream、`onDelta` 分支、`isRetryableApiError` + `withoutReasoning` 重试）在 12 个函数里几乎逐字相同。文件涨到 1744 行，添加新协议或新调用类型成本高，且每次修改都要在 4 处保持一致，易遗漏。

## 决策

引入 `ProviderAdapter` 抽象，把四种协议的 shape 差异封装到 4 个数据驱动的适配器对象里：

```ts
interface ProviderAdapter {
  kind: 'responses' | 'chat' | 'gemini' | 'anthropic';
  buildImageBody(dataUrl, settings, config): Record<string, unknown>;
  buildTextBody(text, settings, config): Record<string, unknown>;
  buildFollowUpBody(question, context, settings, config): Record<string, unknown>;
  extractAnswer(data): ModelAnswer;
  extractStreamDelta(data): string;
}

const responsesAdapter: ProviderAdapter = { ... };
const chatAdapter: ProviderAdapter = { ... };
const geminiAdapter: ProviderAdapter = { ... };
const anthropicAdapter: ProviderAdapter = { ... };

function selectAdapter(config: ApiConfig): ProviderAdapter {
  if (config.apiProviderType === 'gemini') return geminiAdapter;
  if (config.apiProviderType === 'anthropic') return anthropicAdapter;
  if (config.apiMode === 'responses') return responsesAdapter;
  return chatAdapter;
}

async function callViaAdapter(adapter, body, config, signal, onDelta) {
  if (onDelta) {
    return postJsonStream(config, body, {
      extractAnswer: adapter.extractAnswer,
      extractDelta: adapter.extractStreamDelta
    }, signal, onDelta);
  }
  return adapter.extractAnswer(await postJson(config, body, signal));
}
```

`explainImageWithMetadata` / `explainRecognizedTextWithMetadata` / `askFollowUpWithLocalHistory` 简化为：

```ts
const adapter = selectAdapter(config);
const body = adapter.buildXxxBody(...);
return callViaAdapter(adapter, body, config, signal, onDelta);
```

`askFollowUpWithPreviousResponse` 是 Responses 协议独有的会话续接路径，依然单独存在但内部也通过 `callViaAdapter(responsesAdapter, ...)` 收敛。

## 影响

- `openaiClient.ts` 从 1744 行 → 1557 行（-187，-11%）。删除了 4 个 image、4 个 text、4 个 follow-up 共 12 个 wrapper 函数，及其穿越 `apiProviderType` / `apiMode` 的两层三分支 if/else 分发。
- 新增协议只需要新建一个 `ProviderAdapter` 对象 + 在 `selectAdapter` 增加分支；不再需要复制 wrapper 函数 / 修改三个 dispatcher。
- 提取器（8 个 `extract*Text` / `extract*StreamDelta`）已先被导出并在 `tests/openaiClientExtractors.test.ts` 覆盖 29 个单元测试，作为重构安全网。
- `ProviderAdapter` 接口、`ApiConfig` 类型和 `selectAdapter` 函数 export 出去后，新增 `tests/openaiClientAdapter.test.ts` 覆盖 10 个测试：dispatch 正确性、4 种 body shape、所有 adapter 接口形状一致。
- 行为完全保持不变：所有 wrapper 函数被一一替换为等价的 `callViaAdapter(...)` 调用，请求 body 和提取器的组合与拆分前完全相同（参见 git diff 与新增测试）。

## 不采用的方案

- **运行时插件机制（动态注册 adapter）**：当前 provider 集合在编译期确定，没有动态加载需求；编译期 4 个 const 比 Map 更易类型检查。
- **把 adapter 拆到独立文件**：1557 行已经可以接受，再拆会让 reasoning 包装器（`withReasoning` / `withGeminiThinking` 等）和 adapter 互相 import。等 openaiClient 继续增长再做。
- **直接用 strategy 类**：使用普通对象 + 函数比 class 更简洁，且类型推断更直接。
- **把 `previous_response_id` 也塞进 ProviderAdapter.buildFollowUpBody**：会强迫 Gemini/Anthropic/Chat 三个 adapter 接收一个永远忽略的参数。保留 `askFollowUpWithPreviousResponse` 作为 Responses 独有路径更直观。

## 后续工作（不在本 ADR 范围）

- proxy server `server/proxy-server.mjs` 与主进程 `openaiClient.ts` 现已共享 `src/shared/providerBodies.mjs` 中的 9 个中性 body 构造器（responses / chat / gemini / anthropic × image/text/followup），各自再叠加自己的 reasoning 包装。是否再把 `ProviderAdapter` 抽象本身也提到 `src/shared/`，等 proxy 路由进一步扩张时再考虑。
