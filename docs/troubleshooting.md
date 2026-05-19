# 排障指南

应用能构建，但本地运行、代理连接、OCR 或模型请求出现问题时，按这里排查。顺序大致沿着用户路径：安装 → 启动开发 → 第一次截图 → 第一次模型调用 → 发布。

## 安装 / 更新问题

### Windows Defender / SmartScreen 拦截安装程序

本项目的 Windows 安装包**未做代码签名**。SmartScreen 在首次启动时可能提示"不受信任的应用"。点击"更多信息" → "仍要运行"。如果所在组织禁止运行未签名二进制，请审查代码后用 `npm run dist` 自行构建。

### `electron-updater` 下载失败

自动更新通过 HTTPS 从 GitHub Releases 拉取。常见原因：

- 用户位于会拦截 HTTPS 的企业代理后——检查 `process.env.HTTPS_PROXY` 是否可达。
- GitHub 对未认证下载做了限流——稍后重试。
- 仓库中的 `release/latest.yml` 指向的 tag 资产还未上传完成。GitHub Actions 工作流完成后稍等几分钟再确认。

### `npm install` 在 Windows 网络或代理后失败

原生依赖（`tesseract.js` worker 脚本、`electron`）在 postinstall 阶段会下载二进制。如果网络拦截：

- 设置 `npm config set registry https://registry.npmmirror.com` 和 `ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/`。
- 企业防火墙后，配置 `HTTPS_PROXY` 后重新运行 `npm install`。

## 开发问题

### Windows `spawn EPERM`

在部分 Windows 或受限的 PowerShell 环境，加载 Vite/Vitest 配置时 `npm run test` 或 `npm run build` 可能报 `Error: spawn EPERM`。

可尝试：

1. 关闭正在运行的 Electron/Vite/Vitest 进程。
2. 从普通 PowerShell 窗口重跑同一命令。
3. 如环境需要，以管理员权限重跑。

这一般是进程启动权限问题，而非 TypeScript 或测试本身失败。

### 端口 5173（或 Vite 选中的端口）被占用

开发脚本会让 `electron-vite` 自动选空闲端口。若多个实例同时运行，通过任务管理器或 `taskkill /im electron.exe /f` 停掉。持续失败通常意味着另一个本地开发服务器（Storybook、其他 Vite 项目）占用了端口。

### DevTools 无法打开

只有用 `npm run dev` 启动时，Ctrl/Cmd+Shift+I 才会接入开发菜单。打包后的应用刻意禁用了这个快捷键。开发时请先聚焦应用窗口再按快捷键。

## 首次启动问题

### 模型列表为空

检查：

- 选中的 API 连接模式正确。
- provider 在主进程配置中拥有 base URL 和 API Key。
- 代理模式拥有可达的代理 URL 和有效的代理 Token。
- 当前 provider 支持其配置 API 类型对应的模型列表接口。

在"设置 > 关于"运行一键诊断，或运行代理语法检查：

```bash
npm run proxy:check
```

### 代理 Token 失效

应用提示代理 Token 无效时：

1. 找代理维护者获取当前 `TUTOR_PROXY_TOKEN` 或具名 Token。
2. 在设置向导或设置页重新填入 Token。
3. 校验代理连接。

不要把真实 Token 粘贴到 Issue、文档、诊断或截图里。

### "API Base URL 指向私有 / 回环地址"

生产构建下，应用会拒绝 `http://127.0.0.1`、`http://localhost`、RFC 1918 和链路本地地址（SSRF 防护）。开发模式 (`NODE_ENV !== 'production'`) 允许回环地址，方便 Ollama、LM Studio 等本地模型网关。

如果生产环境确实需要私有 / VPN 内部端点，请改用代理模式——代理服务运行在可信网络内，可以访问内部主机。

### OCR 语言数据加载失败

本地 OCR 使用 Tesseract 语言数据。如果首次中文或英文 OCR 失败，可能是环境拦截了语言数据下载。

可选方案：

- 切换到图片输入模式，让模型直接接收裁剪后的图像。
- 确保应用能访问 Tesseract 语言数据源。
- 离线部署时，把 `chi_sim.traineddata` 和 `eng.traineddata` 放在 `resources/tessdata/`，再运行 `npm run dist` 或 `npm run publish:win`；打包后的应用会复制该目录到 `resources/tessdata/`，OCR worker 匹配到语言数据时会直接使用。

## 截图 / 显示问题

### 截图看起来不完整

检查：

- 选区在识别前已确认。
- 选区没有被另一个 always-on-top 窗口覆盖。
- macOS 上为应用或启动 Electron 的终端授予"屏幕录制"权限。
- 多显示器时，将工具栏 / 结果面板移开选区后重试。

### 副屏 DPI 不匹配

应用按各显示器的物理像素密度截图。如果笔记本和外接显示器缩放比例不同（如 125% 与 100%），截图坐标会先做归一化。如果保存的截图被拉伸，请用"设置 > 一键诊断"输出和各屏幕的缩放比例提交 Bug——`geometry.test.ts` 已覆盖大部分情形，但新组合时常出现。

## 输出 / 导出问题

### 复制或导出无效

Clipboard API 不可用时，应用会回退到临时 textarea。若复制仍失败，检查 OS 或远程桌面会话是否禁用了剪贴板。导出失败通常会在结果面板显示目标路径或取消状态。

### Markdown 导出包含被转义的 HTML

这是刻意行为。模型输出在渲染前会被转义以防 HTML 注入。导出的 `.md` 文件保持与渲染内容一致；如果需要原始 Markdown，请直接在应用内从会话缓冲区复制。

## 何时提交 Bug

提交 Bug 时附带：

- 应用版本（设置 > 关于）。
- 操作系统及版本。
- 诊断报告截图（应用已对敏感字段脱敏）。
- 使用占位数据的复现步骤。

使用 "Bug report" 模板：<https://github.com/echo0314ww/study-region-tutor/issues/new/choose>。安全问题请改走 `SECURITY.md`。
