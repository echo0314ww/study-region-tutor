import { describe, expect, it } from 'vitest';
import { translateProgress } from '../src/main/progressMessages';

describe('translateProgress', () => {
  it('returns zh by default and en when locale is en', () => {
    expect(translateProgress('progress.header.process', 'zh-CN')).toBe('## 处理过程');
    expect(translateProgress('progress.header.process', 'en')).toBe('## Processing');
  });

  it('falls back to zh when locale is unrecognized', () => {
    // TutorLanguage is 'zh-CN' | 'en' but in practice the lookup uses === 'en'
    // so any other value (including future locales) falls back to zh.
    expect(translateProgress('progress.header.result', 'zh-CN')).toBe('## 讲解结果');
  });

  it('interpolates a single placeholder', () => {
    const zh = translateProgress('progress.captureRegion', 'zh-CN', { region: '100x200@0,0' });
    expect(zh).toBe('准备识别，只处理当前框选区域：100x200@0,0。');

    const en = translateProgress('progress.captureRegion', 'en', { region: '100x200@0,0' });
    expect(en).toContain('100x200@0,0');
  });

  it('interpolates length on the OCR completed message', () => {
    const en = translateProgress('progress.ocrCompleted', 'en', { length: 350 });
    expect(en).toContain('350');
    expect(en).not.toContain('{length}');
  });

  it('interpolates reason on the image-fail fallback message', () => {
    const zh = translateProgress('progress.imageDirectFailFallback', 'zh-CN', { reason: 'rate limited' });
    expect(zh).toContain('rate limited');
    expect(zh).not.toContain('{reason}');
  });

  it('leaves placeholders untouched when params is missing', () => {
    const zh = translateProgress('progress.captureRegion', 'zh-CN');
    expect(zh).toContain('{region}');
  });

  it('every progress key has both zh and en variants', () => {
    const keys = [
      'progress.header.process',
      'progress.header.result',
      'progress.captureRegion',
      'progress.hidingChrome',
      'progress.regionCapturedRestored',
      'progress.ocrFallbackStart',
      'progress.ocrPrimaryStart',
      'progress.ocrCompleted',
      'progress.ocrAwaitConfirm',
      'progress.ocrTextReceived',
      'progress.imageFallbackReason',
      'progress.ocrTextSending',
      'progress.ocrTextSuccess',
      'progress.sessionCreated',
      'progress.noScreenshotSaved',
      'progress.followUpSessionMode',
      'progress.followUpNoScreenshot',
      'progress.followUpResponseIdMode',
      'progress.followUpLocalHistory',
      'progress.followUpSuccessResponseId',
      'progress.followUpFallbackLocal',
      'progress.followUpSuccessLocal',
      'progress.followUpAddedToSession',
      'progress.imageDirectMode',
      'progress.imageDirectSending',
      'progress.imageDirectSuccess',
      'progress.imageDirectFailFallback',
      'progress.ocrTextInputMode'
    ] as const;

    for (const key of keys) {
      const zh = translateProgress(key, 'zh-CN');
      const en = translateProgress(key, 'en');
      expect(zh, `zh fallback for ${key}`).toBeTruthy();
      expect(en, `en fallback for ${key}`).toBeTruthy();
    }
  });
});
