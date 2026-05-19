# 0006: OCR 引擎 —— Tesseract.js + 多候选预处理

日期：2025-05-18
状态：已采纳

## 背景

Study Region Tutor 需要在第三方 API 拒绝图像（限流、超大 payload、模型不支持视觉）时回退到本地 OCR。OCR 步骤必须：

- 在语言数据下载完成后能完全离线运行。
- 处理简体中文与英文文本，包括数学题中的下标 / 上标。
- 给典型用户带来的额外下载控制在 100 MB 内。
- 遵循渲染层安全模型（渲染层不带原生扩展；OCR 在主进程或 worker 中跑）。
- 干净地响应 abort/cancel，让用户能停止慢识别。

裁剪后的截图已经以 `data:image/png;base64,...` URL 形式驻留在主进程内存中，可直接在主进程跑 OCR 而不必再过一道进程边界。

## 决策

在主进程使用 **`tesseract.js@^7`**，配置如下：

- 每种语言的 `Tesseract.createWorker(lang, OEM.LSTM_ONLY)` 在 idle 120 秒后才被终止。这让连续截图能摊销 ~2-3 秒的 worker 启动开销，同时在会话结束后释放内存。
- 内部队列 (`workerCache.queue`)，对同一语言的并发识别请求串行排队到一个 worker；不同语言的并发请求各自拥有独立 worker。
- `langPath` 解析自 `resources/tessdata/`（打包后）或 `process.cwd()/resources/tessdata/`（开发），让离线安装不必访问 `tessdata.projectnaptha.com`。
- `createEnhancedImages` 中的多候选预处理：
  - 选中语言的原图。
  - Otsu 二值化版本（帮助数学符号）。
  - 对比度增强版。
  - 反相二值化版本（适配深色截图）。
  - 全部以 PSM `SPARSE_TEXT` 跑一次，外加原本 `AUTO` 的一次。
- "auto" 预处理模式会尝试相关候选并返回置信度最高的文本；"数学模式" 在用户启用时加一次仅英文的公式识别。
- 取消通过 `Promise.race(task, abortPromise)` 实现。**不**在 abort 时终止共享 worker，因为队列中可能还有被取消请求后面的工作——见 commit history 中 ADR-0001 以及 `src/main/ocr.ts` 的 Bug 修复（abort 误终止 worker 的 Bug 就是当前设计的动因）。

## 备选方案

| 方案 | 拒绝原因 |
| --- | --- |
| 通过 N-API 绑定 `libtesseract` | 安装体积变大，破坏 `electron-builder` 跨架构打包，每个 Electron 版本需要重新做 ABI 重建。 |
| 云 OCR（Google Vision / Azure / AWS Textract） | 多一份凭据、多一次网络往返，与项目"本地优先"定位冲突，尤其用户的主 API 已经是云 LLM。 |
| 通过 Python sidecar 跑 `paddleocr` | 携带 200+ MB 运行时；多平台 Electron 部署 / 签名负担远大于 `tesseract.js`。 |
| `@nut-tree/tesseract-bind` 或其他 wasm 封装 | 最终都包装同一个 Tesseract LSTM 模型；`tesseract.js` 本身就是 wasm，正符合沙箱需求。 |
| 不做 OCR，强制走图像模式 API | 等于排除只支持文本的 LLM 用户（旧版 Anthropic、本地 LLM 网关）。 |

## 影响

**好处**

- 无原生依赖；`npm install` 在所有支持的平台都能跑。
- worker 缓存让连续截图更流畅。
- 多候选预处理对公式和深色截图的召回率明显提升。
- 取消是真实生效的（abort 会中断 JS 侧等待 Promise），即使 wasm 无法在识别中途自己抢断。

**代价**

- 首次识别要承担 2-3 秒的 worker 启动。
- Wasm OCR 比原生慢约 2-3 倍；长文段每个候选可能耗时 4-6 秒。
- `tesseract.js@7` 是较新的 major；我们用 `~` 锁次版本以减少意外破坏。
- 语言数据共 ~7 MB（`chi_sim.traineddata`、`eng.traineddata`）。我们用 `extraResources` 内置以适配离线安装；Windows 安装包因此变大，但避免了首次运行时下载失败。

## 后续

- 把 OCR 迁到独立的 `MessageChannelMain` worker，让主进程在长识别期间不卡顿。另行跟进。
- 在"设置 > 工具"加入 Anki 风格的置信度分布图，让用户判断是否改预处理模式重试。
