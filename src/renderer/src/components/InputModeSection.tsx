import type { InputMode, OcrLanguage, OcrPreprocessMode, TutorSettings } from '../../../shared/types';
import { useTranslation } from '../i18n';

export interface InputModeSectionProps {
  settings: TutorSettings;
  onSettingsChange: (updater: (current: TutorSettings) => TutorSettings) => void;
}

/**
 * Input mode group: choose image/OCR mode, OCR language, math mode toggle,
 * and OCR preprocessing. OCR-only controls are disabled (and show a tooltip)
 * when the user is sending images directly.
 */
export function InputModeSection({ settings, onSettingsChange }: InputModeSectionProps): JSX.Element {
  const { t } = useTranslation();
  const ocrDisabledReason = settings.inputMode !== 'ocr-text' ? t('settings.inputMode.ocrDisabled') : undefined;

  return (
    <>
      <label>
        {t('settings.inputMode')}
        <select
          value={settings.inputMode}
          onChange={(event) =>
            onSettingsChange((current) => ({ ...current, inputMode: event.target.value as InputMode }))
          }
        >
          <option value="image">{t('settings.inputMode.image')}</option>
          <option value="ocr-text">{t('settings.inputMode.ocr')}</option>
        </select>
      </label>
      <label>
        {t('settings.ocrLang')}
        <select
          value={settings.ocrLanguage}
          onChange={(event) =>
            onSettingsChange((current) => ({ ...current, ocrLanguage: event.target.value as OcrLanguage }))
          }
          disabled={settings.inputMode !== 'ocr-text'}
          title={ocrDisabledReason}
        >
          <option value="chi_sim">{t('settings.ocrLang.zh')}</option>
          <option value="eng">{t('settings.ocrLang.en')}</option>
        </select>
      </label>
      <label className="toggle-row">
        <input
          type="checkbox"
          checked={settings.ocrMathMode}
          disabled={settings.inputMode !== 'ocr-text'}
          title={ocrDisabledReason}
          onChange={(event) => onSettingsChange((current) => ({ ...current, ocrMathMode: event.target.checked }))}
        />
        {t('settings.ocrMathMode')}
      </label>
      <label>
        {t('settings.ocrPreprocess')}
        <select
          value={settings.ocrPreprocessMode}
          onChange={(event) =>
            onSettingsChange((current) => ({
              ...current,
              ocrPreprocessMode: event.target.value as OcrPreprocessMode
            }))
          }
          disabled={settings.inputMode !== 'ocr-text'}
          title={ocrDisabledReason}
        >
          <option value="auto">{t('settings.ocrPreprocess.auto')}</option>
          <option value="none">{t('settings.ocrPreprocess.none')}</option>
          <option value="contrast">{t('settings.ocrPreprocess.contrast')}</option>
          <option value="binary">{t('settings.ocrPreprocess.binary')}</option>
          <option value="multi">{t('settings.ocrPreprocess.multi')}</option>
        </select>
      </label>
    </>
  );
}
