import { app, BrowserWindow, dialog, ipcMain, screen, type WebContents } from 'electron';
import { is } from '@electron-toolkit/utils';
import electronUpdater from 'electron-updater';
import type { ProgressInfo, UpdateInfo } from 'electron-updater';
import { join } from 'node:path';
import { IPC_CHANNELS } from '../shared/ipc';
import {
  parseCancelRequest,
  parseEndQuestionSessionRequest,
  parseBooleanFlag,
  parseExportConversationRequest,
  parseExportStudyLibraryRequest,
  parseExtractStudyMetadataRequest,
  parseExplainRecognizedTextRequest,
  parseExplainRequest,
  parseFollowUpRequest,
  parseOptionalProxyServiceUrl,
  parseOptionalTutorSettings,
  parseProxyToken,
  parseRecognizeRegionRequest,
  parseRunDiagnosticsRequest,
  parseRunPromptEvalRequest,
  parseStudyLibraryBackup,
  parseTutorSettings
} from '../shared/validators';
import type {
  AnnouncementEvent,
  ApiRuntimeDefaults,
  ExportConversationResult,
  ExtractStudyMetadataResult,
  ExplainRequest,
  ExplainRegionResult,
  ExplainResult,
  FollowUpResult,
  InputMode,
  ModelListResult,
  OcrPreviewReason,
  OcrPreviewResult,
  RegionBounds,
  RunPromptEvalRequest,
  RunPromptEvalResult,
  StudyLibraryBackup,
  TutorLanguage,
  TutorSettings,
  UpdateStatusEvent
} from '../shared/types';
import { getVirtualBounds } from './geometry';
import { loadLocalEnv, userConfigEnvDir } from './env';
import { abortableDelay, isOperationCanceled, throwIfAborted } from './cancel';
import { translateProgress, type ProgressMessageKey } from './progressMessages';
import type { ModelAnswer } from './openaiClient';
import {
  askFollowUp,
  explainImageWithMetadata,
  explainRecognizedTextWithMetadata,
  extractStudyMetadataFromText,
  getRuntimeApiDefaults,
  listApiProviders,
  listAvailableModels
} from './openaiClient';
import { disposeOcrWorkers, recognizeTextFromDataUrl } from './ocr';
import {
  appendQuestionSessionTurn,
  createQuestionSession,
  endQuestionSession,
  toFollowUpContext,
  updateQuestionSessionResponseId
} from './questionSessions';
import {
  checkProxyHealth,
  connectAnnouncementStream,
  fetchLatestAnnouncement,
  stopAnnouncementStream
} from './announcementClient';
import { captureRegionAsDataUrl, setScreenshotDebugMode } from './screenshot';
import {
  proxyAskFollowUp,
  proxyExplainImageWithMetadata,
  proxyExplainRecognizedTextWithMetadata,
  proxyExtractStudyMetadataFromText,
  proxyListApiProviders,
  proxyListAvailableModels
} from './proxyClient';
import { clearSavedProxyToken, hasSavedProxyToken, saveProxyToken } from './proxyTokenStore';
import { runDiagnostics } from './diagnostics';
import { exportConversationMarkdown, exportStudyLibrary } from './exportConversation';

const { autoUpdater } = electronUpdater;

let mainWindow: BrowserWindow | undefined;
const activeRequestControllers = new Map<string, AbortController>();
let isMousePassthroughEnabled = false;
let latestUpdateStatus: UpdateStatusEvent = {
  status: 'idle',
  message: '尚未检查更新。',
  messageKey: 'update.status.idle'
};

function currentVirtualBounds(): RegionBounds {
  return getVirtualBounds(
    screen.getAllDisplays().map((display) => ({
      id: display.id,
      scaleFactor: display.scaleFactor,
      bounds: display.bounds
    }))
  );
}

function loadAppEnv(): void {
  loadLocalEnv({
    userConfigDir: userConfigEnvDir(app.getPath('appData')),
    includeWorkingDirectory: is.dev
  });
}

function localEnvPath(): string {
  return join(userConfigEnvDir(app.getPath('appData')), '.env.local');
}

function runtimeApiDefaults(): ApiRuntimeDefaults {
  const defaults = getRuntimeApiDefaults();

  return {
    ...defaults,
    localEnvPath: localEnvPath(),
    hasProxyToken: defaults.hasProxyToken || hasSavedProxyToken()
  };
}

function createWindow(): void {
  const bounds = currentVirtualBounds();

  mainWindow = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    title: 'Study Region Tutor',
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      allowRunningInsecureContent: false
    }
  });
  isMousePassthroughEnabled = false;

  mainWindow.on('closed', () => {
    stopAnnouncementStream();
    mainWindow = undefined;
    isMousePassthroughEnabled = false;
  });

  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.setAlwaysOnTop(true, 'screen-saver');

  if (is.dev && process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }
}

function emitUpdateStatus(status: UpdateStatusEvent): void {
  latestUpdateStatus = status;
  mainWindow?.webContents.send(IPC_CHANNELS.updateStatus, status);
}

function setMousePassthrough(ignored: boolean): void {
  if (!mainWindow || mainWindow.isDestroyed() || isMousePassthroughEnabled === ignored) {
    return;
  }

  isMousePassthroughEnabled = ignored;
  mainWindow.setIgnoreMouseEvents(ignored, ignored ? { forward: true } : undefined);
}

function updateVersion(info: UpdateInfo): string | undefined {
  return typeof info.version === 'string' && info.version ? info.version : undefined;
}

function registerAutoUpdater(): void {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;

  autoUpdater.on('checking-for-update', () => {
    emitUpdateStatus({
      status: 'checking',
      message: '正在检查 GitHub Releases 上的新版本。',
      messageKey: 'update.status.checking'
    });
  });

  autoUpdater.on('update-available', (info) => {
    emitUpdateStatus({
      status: 'available',
      message: '发现新版本。点击"立即更新"后才会下载更新包。',
      messageKey: 'update.status.available',
      version: updateVersion(info)
    });
  });

  autoUpdater.on('update-not-available', (info) => {
    emitUpdateStatus({
      status: 'not-available',
      message: '当前已经是最新版本。',
      messageKey: 'update.status.notAvailable',
      version: updateVersion(info)
    });
  });

  autoUpdater.on('download-progress', (progress: ProgressInfo) => {
    const percent = Math.round(progress.percent);
    emitUpdateStatus({
      status: 'downloading',
      message: `正在下载更新：${percent}%。`,
      messageKey: 'update.status.downloading',
      messageParams: { percent },
      percent: progress.percent
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    emitUpdateStatus({
      status: 'downloaded',
      message: '更新已下载完成，重启应用后会安装。',
      messageKey: 'update.status.downloaded',
      version: updateVersion(info),
      percent: 100
    });
  });

  autoUpdater.on('error', (error) => {
    const detail = errorMessage(error);
    emitUpdateStatus({
      status: 'error',
      message: `更新流程失败：${detail}`,
      messageKey: 'update.status.error',
      messageParams: { detail }
    });
  });
}

async function checkForUpdates(): Promise<void> {
  if (process.platform !== 'win32') {
    emitUpdateStatus({
      status: 'error',
      message: '当前只配置了 Windows 版本自动更新。',
      messageKey: 'update.status.windowsOnly'
    });
    return;
  }

  if (is.dev) {
    emitUpdateStatus({
      status: 'not-available',
      message: '开发模式不会连接 GitHub 检查更新；请在打包后的 Windows 应用中测试。',
      messageKey: 'update.status.devSkipCheck'
    });
    return;
  }

  await autoUpdater.checkForUpdates();
}

async function downloadUpdate(): Promise<void> {
  if (process.platform !== 'win32') {
    emitUpdateStatus({
      status: 'error',
      message: '当前只配置了 Windows 版本自动更新。',
      messageKey: 'update.status.windowsOnly'
    });
    return;
  }

  if (is.dev) {
    emitUpdateStatus({
      status: 'not-available',
      message: '开发模式不会下载更新包；请在打包后的 Windows 应用中测试。',
      messageKey: 'update.status.devSkipDownload'
    });
    return;
  }

  if (latestUpdateStatus.status !== 'available') {
    emitUpdateStatus({
      status: 'error',
      message: '当前没有可下载的新版本，请先检查更新。',
      messageKey: 'update.status.nothingToDownload'
    });
    return;
  }

  emitUpdateStatus({
    status: 'downloading',
    message: '正在下载更新：0%。',
    version: latestUpdateStatus.version,
    percent: 0
  });

  await autoUpdater.downloadUpdate();
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function regionText(region: RegionBounds): string {
  return `x=${region.x}, y=${region.y}, width=${region.width}, height=${region.height}`;
}

function compactMessage(message: string): string {
  return message.replace(/\s+/g, ' ').trim();
}

function prependProcessLog(processLog: string, answer: string, language: TutorLanguage): string {
  return [processLog, '', translateProgress('progress.header.result', language), '', answer].join('\n');
}

function imageProblemContext(answer: string): string {
  return [
    '用户最初通过截图直接提交了一道学习题目。截图内容不会在会话中继续保存。',
    '后续追问请根据首次回答中已经识别出的题目文本、题型和讲解继续回答。',
    '',
    '首次回答：',
    answer
  ].join('\n');
}

function ocrProblemContext(recognizedText: string, answer: string): string {
  return [
    '用户最初提交了一道学习题目，程序使用本地 OCR 得到以下题目文本。',
    '',
    'OCR 题目文本：',
    recognizedText,
    '',
    '首次回答：',
    answer
  ].join('\n');
}

function createSessionAndResult(
  settings: TutorSettings,
  sourceMode: InputMode,
  problemContext: string,
  firstUserContent: string,
  answer: string,
  responseId: string | undefined,
  processLog: string
): ExplainResult {
  const session = createQuestionSession({
    settings,
    sourceMode,
    problemContext,
    firstUserContent,
    firstAssistantContent: answer,
    responseId
  });

  return {
    text: prependProcessLog(processLog, answer, settings.language),
    sessionId: session.id
  };
}

export type EmitProgress = (key: ProgressMessageKey, params?: Record<string, string | number>) => string;

function createProgressEmitter(
  webContents: WebContents,
  requestId: string,
  language: TutorLanguage
): EmitProgress {
  const lines: string[] = [];
  const header = translateProgress('progress.header.process', language);

  return (key, params): string => {
    lines.push(translateProgress(key, language, params));

    const text = [header, '', ...lines.map((step, index) => `${index + 1}. ${step}`)].join('\n');
    webContents.send(IPC_CHANNELS.explainProgress, { requestId, text });

    return text;
  };
}

function createAnswerDeltaEmitter(webContents: WebContents, requestId: string): (text: string, reset?: boolean) => void {
  return (text: string, reset = false): void => {
    if (!text && !reset) {
      return;
    }

    webContents.send(IPC_CHANNELS.answerDelta, { requestId, text, reset });
  };
}

function beginCancelableRequest(requestId: string): AbortSignal {
  activeRequestControllers.get(requestId)?.abort();

  const controller = new AbortController();
  activeRequestControllers.set(requestId, controller);

  return controller.signal;
}

function finishCancelableRequest(requestId: string): void {
  activeRequestControllers.delete(requestId);
}

function cancelActiveRequest(requestId: string): void {
  const controller = activeRequestControllers.get(requestId);

  if (!controller) {
    return;
  }

  controller.abort();
  // Notify the renderer immediately so the UI state machine can clean up
  // without waiting for the IPC handler's promise to reject.
  mainWindow?.webContents.send(IPC_CHANNELS.requestCancelled, {
    requestId,
    reason: 'user-cancel'
  });
}

function isTrustedSender(event: Electron.IpcMainInvokeEvent): boolean {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return false;
  }

  if (event.sender !== mainWindow.webContents) {
    return false;
  }

  // Reject IPC arriving from sub-frames; only the main frame is allowed to
  // hit privileged channels (file dialogs, app quit, model calls, etc.).
  const senderFrame = event.senderFrame;

  if (senderFrame && senderFrame !== mainWindow.webContents.mainFrame) {
    return false;
  }

  return true;
}

function ensureTrustedSender(event: Electron.IpcMainInvokeEvent): void {
  if (!isTrustedSender(event)) {
    throw new Error('IPC 调用来源未通过校验，已拒绝。');
  }
}

function isProxyMode(settings: TutorSettings): boolean {
  return settings.apiConnectionMode === 'proxy';
}

function explainImageRequest(
  dataUrl: string,
  settings: TutorSettings,
  signal: AbortSignal,
  onDelta: (text: string) => void
): Promise<ModelAnswer> {
  return isProxyMode(settings)
    ? proxyExplainImageWithMetadata(dataUrl, settings, signal, onDelta)
    : explainImageWithMetadata(dataUrl, settings, signal, onDelta);
}

function explainTextRequest(
  recognizedText: string,
  settings: TutorSettings,
  signal: AbortSignal,
  onDelta: (text: string) => void
): Promise<ModelAnswer> {
  return isProxyMode(settings)
    ? proxyExplainRecognizedTextWithMetadata(recognizedText, settings, signal, onDelta)
    : explainRecognizedTextWithMetadata(recognizedText, settings, signal, onDelta);
}

function extractStudyMetadataRequest(
  text: string,
  settings: TutorSettings,
  signal: AbortSignal
): Promise<ExtractStudyMetadataResult['metadata']> {
  return isProxyMode(settings)
    ? proxyExtractStudyMetadataFromText(text, settings, signal)
    : extractStudyMetadataFromText(text, settings, signal);
}

async function runPromptEvalRequest(request: RunPromptEvalRequest, signal: AbortSignal): Promise<RunPromptEvalResult> {
  const inputText = request.inputText.trim();

  if (!inputText) {
    throw new Error('请输入用于评测的题目或 OCR 文本。');
  }

  const runs: RunPromptEvalResult['runs'] = [];

  for (const variant of request.variants) {
    if (signal.aborted) {
      break;
    }

    const startedAt = Date.now();
    const settings: TutorSettings = {
      ...request.settings,
      providerId: variant.providerId || request.settings.providerId,
      model: variant.model || request.settings.model,
      promptTemplateId: variant.promptTemplateId,
      customPromptInstruction: variant.customPromptInstruction ?? request.settings.customPromptInstruction
    };

    try {
      const answer = isProxyMode(settings)
        ? await proxyExplainRecognizedTextWithMetadata(inputText, settings, signal)
        : await explainRecognizedTextWithMetadata(inputText, settings, signal);

      if (signal.aborted) {
        break;
      }

      const output = answer.text.trim();

      runs.push({
        id: variant.id,
        createdAt: new Date(startedAt).toISOString(),
        providerId: settings.providerId,
        model: settings.model,
        promptTemplateId: settings.promptTemplateId || 'standard',
        latencyMs: Date.now() - startedAt,
        outputLength: output.length,
        success: true,
        output
      });
    } catch (error) {
      if (isOperationCanceled(error)) {
        break;
      }

      runs.push({
        id: variant.id,
        createdAt: new Date(startedAt).toISOString(),
        providerId: settings.providerId,
        model: settings.model,
        promptTemplateId: settings.promptTemplateId || 'standard',
        latencyMs: Date.now() - startedAt,
        outputLength: 0,
        success: false,
        output: '',
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }

  return { runs };
}

async function captureRegionForRequest(
  request: Pick<ExplainRequest, 'region'>,
  signal: AbortSignal,
  emitProgress: EmitProgress
): Promise<{ dataUrl: string; processLog: string }> {
  let latestProcessLog = emitProgress('progress.captureRegion', { region: regionText(request.region) });

  mainWindow?.webContents.send(IPC_CHANNELS.setCaptureUiVisible, false);
  latestProcessLog = emitProgress('progress.hidingChrome');

  let dataUrl: string;

  try {
    await abortableDelay(120, signal);
    throwIfAborted(signal);
    dataUrl = await captureRegionAsDataUrl(request.region);
    throwIfAborted(signal);
  } finally {
    mainWindow?.webContents.send(IPC_CHANNELS.setCaptureUiVisible, true);
  }

  latestProcessLog = emitProgress('progress.regionCapturedRestored');

  return { dataUrl, processLog: latestProcessLog };
}

async function createOcrPreviewFromDataUrl(
  dataUrl: string,
  settings: TutorSettings,
  signal: AbortSignal,
  emitProgress: EmitProgress,
  reason: OcrPreviewReason,
  sourceMode: InputMode,
  fallbackReason?: string
): Promise<OcrPreviewResult> {
  let latestProcessLog = emitProgress(
    reason === 'image-fallback' ? 'progress.ocrFallbackStart' : 'progress.ocrPrimaryStart'
  );
  const ocrResult = await recognizeTextFromDataUrl(dataUrl, settings, signal);
  const recognizedText = ocrResult.recognizedText;
  throwIfAborted(signal);
  latestProcessLog = emitProgress('progress.ocrCompleted', { length: recognizedText.length });
  latestProcessLog = emitProgress('progress.ocrAwaitConfirm');

  return {
    type: 'ocr-preview',
    recognizedText,
    processLog: latestProcessLog,
    sourceMode,
    reason,
    previewImageDataUrl: dataUrl,
    candidates: ocrResult.candidates,
    selectedCandidateId: ocrResult.candidates[0]?.id,
    ...(fallbackReason ? { fallbackReason } : {})
  };
}

function confirmedOcrPrompt(recognizedText: string, reason: OcrPreviewReason): string {
  if (reason !== 'image-fallback') {
    return recognizedText;
  }

  return [
    '以下是直接图片接口失败后，本地 OCR 得到并经用户检查/编辑后的题目文字。',
    '请忽略“图片接口失败”这个技术过程，只根据 OCR 文本中的题目进行学习性讲解。',
    '',
    recognizedText
  ].join('\n');
}

function confirmedOcrUserContent(
  recognizedText: string,
  sourceMode: InputMode,
  reason: OcrPreviewReason
): string {
  if (sourceMode === 'image' || reason === 'image-fallback') {
    return [
      '用户通过截图直接发送了一道学习题目，但图片接口失败。',
      '程序随后使用本地 OCR 识别题目文字，并由用户检查/编辑后确认发送。',
      '',
      recognizedText
    ].join('\n');
  }

  return ['用户通过本地 OCR 文本模式提交了一道学习题目，并在发送前检查/编辑了 OCR 文本。', '', recognizedText].join(
    '\n'
  );
}

function registerIpc(): void {
  ipcMain.handle(IPC_CHANNELS.getApiDefaults, (): ApiRuntimeDefaults => runtimeApiDefaults());

  ipcMain.handle(IPC_CHANNELS.listApiProviders, (_event, rawSettings?: unknown) => {
    const settings = parseOptionalTutorSettings(rawSettings);

    return settings && isProxyMode(settings) ? proxyListApiProviders(settings) : listApiProviders();
  });

  ipcMain.handle(IPC_CHANNELS.getOverlayBounds, () => currentVirtualBounds());

  ipcMain.handle(IPC_CHANNELS.getAppVersion, () => app.getVersion());

  ipcMain.handle(IPC_CHANNELS.quitApp, (event): void => {
    ensureTrustedSender(event);
    stopAnnouncementStream();
    for (const controller of activeRequestControllers.values()) {
      controller.abort();
    }
    activeRequestControllers.clear();
    app.quit();
  });

  ipcMain.handle(IPC_CHANNELS.saveProxyToken, (event, rawToken: unknown): ApiRuntimeDefaults => {
    ensureTrustedSender(event);
    const token = parseProxyToken(rawToken);

    saveProxyToken(token);
    return runtimeApiDefaults();
  });

  ipcMain.handle(IPC_CHANNELS.clearProxyToken, (event): ApiRuntimeDefaults => {
    ensureTrustedSender(event);
    clearSavedProxyToken();
    return runtimeApiDefaults();
  });

  ipcMain.handle(IPC_CHANNELS.setDebugMode, (event, rawEnabled: unknown) => {
    ensureTrustedSender(event);
    const enabled = parseBooleanFlag(rawEnabled, 'debugMode');

    setScreenshotDebugMode(Boolean(enabled));
  });

  ipcMain.handle(IPC_CHANNELS.setMousePassthrough, (event, rawIgnored: unknown): void => {
    ensureTrustedSender(event);
    const ignored = parseBooleanFlag(rawIgnored, 'mousePassthrough');

    setMousePassthrough(ignored);
  });

  ipcMain.handle(IPC_CHANNELS.checkForUpdates, async (): Promise<void> => {
    await checkForUpdates();
  });

  ipcMain.handle(IPC_CHANNELS.getUpdateStatus, (): UpdateStatusEvent => latestUpdateStatus);

  ipcMain.handle(IPC_CHANNELS.downloadUpdate, async (): Promise<void> => {
    await downloadUpdate();
  });

  ipcMain.handle(IPC_CHANNELS.installUpdate, (): void => {
    if (latestUpdateStatus.status === 'downloaded') {
      autoUpdater.quitAndInstall(false, true);
    }
  });

  ipcMain.handle(IPC_CHANNELS.getLatestAnnouncement, (_event, rawSourceUrl?: unknown): Promise<AnnouncementEvent> => {
    const sourceUrl = parseOptionalProxyServiceUrl(rawSourceUrl);

    return fetchLatestAnnouncement(sourceUrl);
  });

  ipcMain.handle(IPC_CHANNELS.connectAnnouncements, (event, rawSourceUrl?: unknown): void => {
    const sourceUrl = parseOptionalProxyServiceUrl(rawSourceUrl);

    connectAnnouncementStream(sourceUrl, event.sender);
  });

  ipcMain.handle(IPC_CHANNELS.checkProxyHealth, (_event, rawSourceUrl?: unknown) => {
    const sourceUrl = parseOptionalProxyServiceUrl(rawSourceUrl);

    return checkProxyHealth(sourceUrl);
  });

  ipcMain.handle(IPC_CHANNELS.runDiagnostics, (_event, rawRequest: unknown) => {
    const request = parseRunDiagnosticsRequest(rawRequest);

    return runDiagnostics(request, localEnvPath());
  });

  ipcMain.handle(
    IPC_CHANNELS.exportConversation,
    (_event, rawRequest: unknown): Promise<ExportConversationResult> => {
      const request = parseExportConversationRequest(rawRequest);

      return exportConversationMarkdown(mainWindow, request);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.exportStudyLibrary,
    (_event, rawRequest: unknown): Promise<ExportConversationResult> => {
      const request = parseExportStudyLibraryRequest(rawRequest);

      return exportStudyLibrary(mainWindow, request);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.exportStudyBackup,
    async (event, rawBackup: unknown): Promise<{ saved: boolean; path?: string }> => {
      ensureTrustedSender(event);
      const backup = parseStudyLibraryBackup(rawBackup);

      if (!mainWindow) {
        throw new Error('主窗口不可用，请稍后重试。');
      }

      const result = await dialog.showSaveDialog(mainWindow, {
        title: '导出学习数据备份',
        defaultPath: `study-backup-${new Date().toISOString().slice(0, 10)}.json`,
        filters: [{ name: 'JSON', extensions: ['json'] }]
      });

      if (result.canceled || !result.filePath) {
        return { saved: false };
      }

      const { writeFile } = await import('node:fs/promises');
      await writeFile(result.filePath, JSON.stringify(backup, null, 2), 'utf-8');

      return { saved: true, path: result.filePath };
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.importStudyBackup,
    async (event): Promise<{ imported: boolean; backup?: StudyLibraryBackup }> => {
      ensureTrustedSender(event);
      if (!mainWindow) {
        throw new Error('主窗口不可用，请稍后重试。');
      }

      const result = await dialog.showOpenDialog(mainWindow, {
        title: '导入学习数据备份',
        filters: [{ name: 'JSON', extensions: ['json'] }],
        properties: ['openFile']
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { imported: false };
      }

      const { readFile } = await import('node:fs/promises');
      const content = await readFile(result.filePaths[0], 'utf-8');
      const parsed = parseStudyLibraryBackup(JSON.parse(content));

      return { imported: true, backup: parsed };
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.extractStudyMetadata,
    async (_event, rawRequest: unknown): Promise<ExtractStudyMetadataResult> => {
      const request = parseExtractStudyMetadataRequest(rawRequest);
      const requestId = `metadata:${Date.now()}:${Math.random().toString(36).slice(2)}`;
      const signal = beginCancelableRequest(requestId);

      try {
        return {
          metadata: await extractStudyMetadataRequest(request.text, request.settings, signal)
        };
      } finally {
        finishCancelableRequest(requestId);
      }
    }
  );

  ipcMain.handle(IPC_CHANNELS.runPromptEval, (_event, rawRequest: unknown): Promise<RunPromptEvalResult> => {
    const request = parseRunPromptEvalRequest(rawRequest);
    const requestId = request.requestId || `prompt-eval:${Date.now()}:${Math.random().toString(36).slice(2)}`;
    const signal = beginCancelableRequest(requestId);

    return runPromptEvalRequest(request, signal).finally(() => {
      finishCancelableRequest(requestId);
    });
  });

  ipcMain.handle(IPC_CHANNELS.listModels, (_event, rawSettings: unknown): Promise<ModelListResult> => {
    const settings = parseTutorSettings(rawSettings);

    return isProxyMode(settings) ? proxyListAvailableModels(settings) : listAvailableModels(settings);
  });

  ipcMain.handle(IPC_CHANNELS.cancelRequest, (_event, rawRequest: unknown): void => {
    const request = parseCancelRequest(rawRequest);

    cancelActiveRequest(request.requestId);
  });

  ipcMain.handle(IPC_CHANNELS.endQuestionSession, (_event, rawRequest: unknown): void => {
    const request = parseEndQuestionSessionRequest(rawRequest);

    endQuestionSession(request.sessionId);
  });

  ipcMain.handle(IPC_CHANNELS.recognizeRegion, async (event, rawRequest: unknown): Promise<OcrPreviewResult> => {
    const request = parseRecognizeRegionRequest(rawRequest);
    const signal = beginCancelableRequest(request.requestId);
    const emitProgress = createProgressEmitter(event.sender, request.requestId, request.settings.language);

    try {
      const { dataUrl } = await captureRegionForRequest(request, signal, emitProgress);
      return createOcrPreviewFromDataUrl(
        dataUrl,
        request.settings,
        signal,
        emitProgress,
        'ocr-mode',
        'ocr-text'
      );
    } finally {
      finishCancelableRequest(request.requestId);
    }
  });

  ipcMain.handle(
    IPC_CHANNELS.explainRecognizedText,
    async (event, rawRequest: unknown): Promise<ExplainResult> => {
      const request = parseExplainRecognizedTextRequest(rawRequest);
      const signal = beginCancelableRequest(request.requestId);
      const emitProgress = createProgressEmitter(event.sender, request.requestId, request.settings.language);
      const emitAnswerDelta = createAnswerDeltaEmitter(event.sender, request.requestId);

      try {
        const recognizedText = request.recognizedText.trim();

        if (!recognizedText) {
          throw new Error('OCR 结果为空，请重新框选更清晰的题目区域。');
        }

        let latestProcessLog = emitProgress('progress.ocrTextReceived');

        if (request.reason === 'image-fallback' && request.fallbackReason) {
          latestProcessLog = emitProgress('progress.imageFallbackReason', { reason: compactMessage(request.fallbackReason) });
        }

        latestProcessLog = emitProgress('progress.ocrTextSending');
        const answer = await explainTextRequest(
          confirmedOcrPrompt(recognizedText, request.reason),
          request.settings,
          signal,
          emitAnswerDelta
        );
        throwIfAborted(signal);
        latestProcessLog = emitProgress('progress.ocrTextSuccess');
        latestProcessLog = emitProgress('progress.sessionCreated');
        latestProcessLog = emitProgress('progress.noScreenshotSaved');

        return createSessionAndResult(
          request.settings,
          request.sourceMode,
          ocrProblemContext(recognizedText, answer.text),
          confirmedOcrUserContent(recognizedText, request.sourceMode, request.reason),
          answer.text,
          answer.responseId,
          latestProcessLog
        );
      } finally {
        finishCancelableRequest(request.requestId);
      }
    }
  );

  ipcMain.handle(IPC_CHANNELS.askFollowUp, async (event, rawRequest: unknown): Promise<FollowUpResult> => {
    const request = parseFollowUpRequest(rawRequest);
    const signal = beginCancelableRequest(request.requestId);
    const emitProgress = createProgressEmitter(event.sender, request.requestId, request.settings.language);
    const emitAnswerDelta = createAnswerDeltaEmitter(event.sender, request.requestId);

    try {
      let latestProcessLog = emitProgress('progress.followUpSessionMode');
      const context = toFollowUpContext(request.sessionId);

      latestProcessLog = emitProgress('progress.followUpNoScreenshot');

      if (context.previousResponseId && request.settings.apiMode !== 'chat-completions') {
        latestProcessLog = emitProgress('progress.followUpResponseIdMode');
      } else {
        latestProcessLog = emitProgress('progress.followUpLocalHistory');
      }

      const answer = isProxyMode(request.settings)
        ? await proxyAskFollowUp(request.question, context, request.settings, signal, emitAnswerDelta)
        : await askFollowUp(request.question, context, request.settings, signal, emitAnswerDelta);
      throwIfAborted(signal);

      if (answer.usedPreviousResponse) {
        latestProcessLog = emitProgress('progress.followUpSuccessResponseId');
      } else if (context.previousResponseId) {
        latestProcessLog = emitProgress('progress.followUpFallbackLocal');
      } else {
        latestProcessLog = emitProgress('progress.followUpSuccessLocal');
      }

      latestProcessLog = emitProgress('progress.followUpAddedToSession');
      appendQuestionSessionTurn(request.sessionId, {
        role: 'user',
        content: request.question.trim()
      });
      appendQuestionSessionTurn(request.sessionId, {
        role: 'assistant',
        content: answer.text
      });
      updateQuestionSessionResponseId(request.sessionId, answer.responseId);

      return {
        text: prependProcessLog(latestProcessLog, answer.text, request.settings.language),
        sessionId: request.sessionId
      };
    } finally {
      finishCancelableRequest(request.requestId);
    }
  });

  ipcMain.handle(IPC_CHANNELS.explainRegion, async (event, rawRequest: unknown): Promise<ExplainRegionResult> => {
    const request = parseExplainRequest(rawRequest);
    const signal = beginCancelableRequest(request.requestId);
    const emitProgress = createProgressEmitter(event.sender, request.requestId, request.settings.language);
    const emitAnswerDelta = createAnswerDeltaEmitter(event.sender, request.requestId);

    try {
      const { dataUrl, processLog } = await captureRegionForRequest(request, signal, emitProgress);
      let latestProcessLog = processLog;

      if (request.settings.inputMode === 'image') {
        latestProcessLog = emitProgress('progress.imageDirectMode');
        latestProcessLog = emitProgress('progress.imageDirectSending');

        try {
          const answer = await explainImageRequest(dataUrl, request.settings, signal, emitAnswerDelta);
          throwIfAborted(signal);
          latestProcessLog = emitProgress('progress.imageDirectSuccess');
          latestProcessLog = emitProgress('progress.sessionCreated');
          latestProcessLog = emitProgress('progress.noScreenshotSaved');
          return createSessionAndResult(
            request.settings,
            'image',
            imageProblemContext(answer.text),
            '用户通过截图直接发送了一道学习题目。',
            answer.text,
            answer.responseId,
            latestProcessLog
          );
        } catch (imageError) {
          if (isOperationCanceled(imageError)) {
            throw imageError;
          }

          // Some third-party providers accept short image requests but fail on larger
          // vision payloads. Keep the screenshot local and let the user confirm OCR text.
          const imageErrorText = errorMessage(imageError);
          latestProcessLog = emitProgress('progress.imageDirectFailFallback', { reason: compactMessage(imageErrorText) });
          emitAnswerDelta('', true);
          return createOcrPreviewFromDataUrl(
            dataUrl,
            request.settings,
            signal,
            emitProgress,
            'image-fallback',
            'image',
            imageErrorText
          );
        }
      } else {
        latestProcessLog = emitProgress('progress.ocrTextInputMode');
        return createOcrPreviewFromDataUrl(dataUrl, request.settings, signal, emitProgress, 'ocr-mode', 'ocr-text');
      }
    } finally {
      finishCancelableRequest(request.requestId);
    }
  });
}

app.whenReady().then(() => {
  loadAppEnv();
  registerIpc();
  registerAutoUpdater();
  createWindow();

  if (process.platform === 'win32' && !is.dev) {
    setTimeout(() => {
      void checkForUpdates().catch((error) => {
        emitUpdateStatus({
          status: 'error',
          message: `更新流程失败：${errorMessage(error)}`
        });
      });
    }, 3000);
  }

  let displayMetricsTimer: ReturnType<typeof setTimeout> | undefined;
  screen.on('display-added', () => mainWindow?.setBounds(currentVirtualBounds()));
  screen.on('display-removed', () => mainWindow?.setBounds(currentVirtualBounds()));
  screen.on('display-metrics-changed', () => {
    clearTimeout(displayMetricsTimer);
    displayMetricsTimer = setTimeout(() => mainWindow?.setBounds(currentVirtualBounds()), 200);
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
}).catch((error) => {
  console.error('[app] Failed to initialize:', error);
  app.quit();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

let isQuittingAfterOcrDispose = false;

app.on('before-quit', (event) => {
  if (isQuittingAfterOcrDispose) {
    return;
  }

  event.preventDefault();
  isQuittingAfterOcrDispose = true;

  const forceQuitTimer = setTimeout(() => {
    console.warn('[before-quit] OCR dispose timed out after 5s, forcing quit.');
    app.quit();
  }, 5000);

  void disposeOcrWorkers().finally(() => {
    clearTimeout(forceQuitTimer);
    app.quit();
  });
});
