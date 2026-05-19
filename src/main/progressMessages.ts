// Progress / process-log message catalog used by the main process to produce
// localized progress text without depending on the renderer's i18n bundle.
// Both Chinese and English variants are kept here; the renderer never reads
// this file. Keep keys in sync with the call sites in `src/main/index.ts`.

import type { TutorLanguage } from '../shared/types';

export type ProgressMessageKey =
  | 'progress.header.process'
  | 'progress.header.result'
  | 'progress.captureRegion'
  | 'progress.hidingChrome'
  | 'progress.regionCapturedRestored'
  | 'progress.ocrFallbackStart'
  | 'progress.ocrPrimaryStart'
  | 'progress.ocrCompleted'
  | 'progress.ocrAwaitConfirm'
  | 'progress.ocrTextReceived'
  | 'progress.imageFallbackReason'
  | 'progress.ocrTextSending'
  | 'progress.ocrTextSuccess'
  | 'progress.sessionCreated'
  | 'progress.noScreenshotSaved'
  | 'progress.followUpSessionMode'
  | 'progress.followUpNoScreenshot'
  | 'progress.followUpResponseIdMode'
  | 'progress.followUpLocalHistory'
  | 'progress.followUpSuccessResponseId'
  | 'progress.followUpFallbackLocal'
  | 'progress.followUpSuccessLocal'
  | 'progress.followUpAddedToSession'
  | 'progress.imageDirectMode'
  | 'progress.imageDirectSending'
  | 'progress.imageDirectSuccess'
  | 'progress.imageDirectFailFallback'
  | 'progress.ocrTextInputMode';

interface MessageVariants {
  zh: string;
  en: string;
}

const MESSAGES: Record<ProgressMessageKey, MessageVariants> = {
  'progress.header.process': {
    zh: '## 处理过程',
    en: '## Processing'
  },
  'progress.header.result': {
    zh: '## 讲解结果',
    en: '## Result'
  },
  'progress.captureRegion': {
    zh: '准备识别，只处理当前框选区域：{region}。',
    en: 'Preparing recognition. Will process the selected region only: {region}.'
  },
  'progress.hidingChrome': {
    zh: '正在隐藏应用控制层，避免把按钮和结果窗口截入图片。',
    en: 'Hiding app chrome so buttons and the result panel are not captured.'
  },
  'progress.regionCapturedRestored': {
    zh: '已完成区域截图，并已恢复应用控制层。',
    en: 'Captured the selected region and restored the app chrome.'
  },
  'progress.ocrFallbackStart': {
    zh: '正在对同一张截图执行本地 OCR 兜底。',
    en: 'Running local OCR as fallback on the same screenshot.'
  },
  'progress.ocrPrimaryStart': {
    zh: '正在对截图执行本地 OCR。',
    en: 'Running local OCR on the screenshot.'
  },
  'progress.ocrCompleted': {
    zh: '本地 OCR 已完成，OCR 结果长度：{length} 个字符。',
    en: 'Local OCR finished. OCR result length: {length} characters.'
  },
  'progress.ocrAwaitConfirm': {
    zh: '已暂停发送第三方文本接口，等待你检查 OCR 识别结果。',
    en: 'Paused before calling the third-party text API. Review the OCR text first.'
  },
  'progress.ocrTextReceived': {
    zh: '已收到你确认后的 OCR 文本。',
    en: 'Received your confirmed OCR text.'
  },
  'progress.imageFallbackReason': {
    zh: '此前图片接口失败原因：{reason}',
    en: 'Previous image API failure reason: {reason}'
  },
  'progress.ocrTextSending': {
    zh: '正在将确认后的 OCR 文本发送给第三方文本接口进行题目讲解。',
    en: 'Sending the confirmed OCR text to the third-party text API for explanation.'
  },
  'progress.ocrTextSuccess': {
    zh: 'OCR 文本接口请求成功，已生成讲解结果。',
    en: 'OCR text API succeeded. Explanation generated.'
  },
  'progress.sessionCreated': {
    zh: '已创建本题会话，可以继续围绕这道题追问。',
    en: 'Question session created. You can keep asking follow-up questions about it.'
  },
  'progress.noScreenshotSaved': {
    zh: '未保存截图到磁盘，也未记录截图内容。',
    en: 'No screenshot was saved to disk; its contents were not logged.'
  },
  'progress.followUpSessionMode': {
    zh: '当前处于题目会话模式，正在准备发送追问。',
    en: 'In question-session mode. Preparing the follow-up request.'
  },
  'progress.followUpNoScreenshot': {
    zh: '不会重新截图，也不会发送原始截图；只发送本题文本上下文、会话历史和你的追问。',
    en: 'Not re-capturing or re-sending the original screenshot — only the question text, conversation history, and your follow-up will be sent.'
  },
  'progress.followUpResponseIdMode': {
    zh: '检测到上一轮 Responses response_id，将优先尝试 previous_response_id 会话续接。',
    en: 'Detected a previous Responses response_id; will prefer previous_response_id continuation.'
  },
  'progress.followUpLocalHistory': {
    zh: '当前将使用本地历史上下文模式继续追问。',
    en: 'Will continue the follow-up using local-history-context mode.'
  },
  'progress.followUpSuccessResponseId': {
    zh: '追问请求成功，已使用第三方 API 的 previous_response_id 续接本题。',
    en: 'Follow-up succeeded using the third-party API previous_response_id continuation.'
  },
  'progress.followUpFallbackLocal': {
    zh: '已使用本地历史上下文模式完成追问；第三方会话续接不可用或未被采用。',
    en: 'Follow-up completed in local-history-context mode; third-party continuation was unavailable or not used.'
  },
  'progress.followUpSuccessLocal': {
    zh: '追问请求成功，已使用本地历史上下文完成回答。',
    en: 'Follow-up succeeded using local-history-context answering.'
  },
  'progress.followUpAddedToSession': {
    zh: '已把本轮追问和回答加入当前题目会话。',
    en: 'Added this follow-up and answer to the current question session.'
  },
  'progress.imageDirectMode': {
    zh: '当前输入方式：直接发送图片。',
    en: 'Input mode: send the image directly.'
  },
  'progress.imageDirectSending': {
    zh: '已将该区域截图转换为 PNG base64 data URL，正在发送给第三方图片接口。',
    en: 'Converted the region screenshot to a PNG base64 data URL and sending it to the third-party image API.'
  },
  'progress.imageDirectSuccess': {
    zh: '图片接口请求成功，未启用 OCR 兜底。',
    en: 'Image API succeeded; OCR fallback was not used.'
  },
  'progress.imageDirectFailFallback': {
    zh: '图片接口请求失败，已停止图片直传。失败原因：{reason}',
    en: 'Image API failed; direct image upload stopped. Reason: {reason}'
  },
  'progress.ocrTextInputMode': {
    zh: '当前输入方式：本地 OCR 后发文字。',
    en: 'Input mode: local OCR first, then send the text.'
  }
};

/**
 * Look up a progress message in the requested locale and interpolate `{key}`
 * placeholders. Falls back to zh-CN when the locale is anything other than
 * `en`, mirroring the renderer's `translateMessage` behavior.
 */
export function translateProgress(
  key: ProgressMessageKey,
  locale: TutorLanguage,
  params?: Record<string, string | number>
): string {
  const entry = MESSAGES[key];
  let text = locale === 'en' ? entry.en : entry.zh;

  if (params) {
    for (const [paramKey, value] of Object.entries(params)) {
      text = text.split(`{${paramKey}}`).join(String(value));
    }
  }

  return text;
}
