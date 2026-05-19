import type { FontScaleSetting, ThemeSetting, TutorLanguage, TutorSettings } from '../../../shared/types';
import { useTranslation } from '../i18n';

export interface AppearanceSectionProps {
  settings: TutorSettings;
  onSettingsChange: (updater: (current: TutorSettings) => TutorSettings) => void;
}

/**
 * Appearance / language group: locale, theme, font scale, and the
 * "show reasoning only" toggle.
 */
export function AppearanceSection({ settings, onSettingsChange }: AppearanceSectionProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <div className="settings-section">
      <div className="settings-section-title">{t('settings.language')}</div>
      <label>
        {t('settings.language')}
        <select
          value={settings.language}
          onChange={(event) =>
            onSettingsChange((current) => ({ ...current, language: event.target.value as TutorLanguage }))
          }
        >
          <option value="zh-CN">{t('settings.language.zh')}</option>
          <option value="en">{t('settings.language.en')}</option>
        </select>
      </label>
      <label>
        {t('settings.theme')}
        <select
          value={settings.theme ?? 'system'}
          onChange={(event) =>
            onSettingsChange((current) => ({ ...current, theme: event.target.value as ThemeSetting }))
          }
        >
          <option value="system">{t('settings.theme.system')}</option>
          <option value="light">{t('settings.theme.light')}</option>
          <option value="dark">{t('settings.theme.dark')}</option>
          <option value="high-contrast">{t('settings.theme.highContrast')}</option>
        </select>
      </label>
      <label>
        {t('settings.fontScale')}
        <select
          value={settings.fontScale ?? 'normal'}
          onChange={(event) =>
            onSettingsChange((current) => ({ ...current, fontScale: event.target.value as FontScaleSetting }))
          }
        >
          <option value="small">{t('settings.fontScale.small')}</option>
          <option value="normal">{t('settings.fontScale.normal')}</option>
          <option value="large">{t('settings.fontScale.large')}</option>
          <option value="extra-large">{t('settings.fontScale.extraLarge')}</option>
        </select>
      </label>
      <label className="toggle-row">
        <input
          type="checkbox"
          checked={settings.reasoningOnly}
          onChange={(event) => onSettingsChange((current) => ({ ...current, reasoningOnly: event.target.checked }))}
        />
        {t('settings.reasoningOnly')}
      </label>
    </div>
  );
}
