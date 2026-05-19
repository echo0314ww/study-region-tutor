import { Loader2, RefreshCw } from 'lucide-react';
import type { TutorSettings } from '../../../shared/types';
import type { ProxyHealthStatus } from '../uiTypes';
import { useTranslation } from '../i18n';

export interface ProxyAdvancedSectionProps {
  settings: TutorSettings;
  proxyHealthStatus: ProxyHealthStatus;
  proxyValidationText: string;
  onSettingsChange: (updater: (current: TutorSettings) => TutorSettings) => void;
  onBackToNormal: () => void;
  onProxyHealthStatusChange: (status: ProxyHealthStatus) => void;
  onProxyHealthMessageChange: (message: string) => void;
  onValidateProxyConnection: () => void;
}

/**
 * The proxy-advanced view: dedicated screen for editing the remote proxy URL,
 * validating it, restoring the built-in default, and reading the validation
 * outcome. Reached via the Advanced button in the proxy connection summary.
 */
export function ProxyAdvancedSection({
  settings,
  proxyHealthStatus,
  proxyValidationText,
  onSettingsChange,
  onBackToNormal,
  onProxyHealthStatusChange,
  onProxyHealthMessageChange,
  onValidateProxyConnection
}: ProxyAdvancedSectionProps): JSX.Element {
  const { t } = useTranslation();
  const isChecking = proxyHealthStatus === 'checking';

  return (
    <div className="proxy-advanced-page">
      <div className="settings-action-row">
        <button
          className="secondary-button settings-advanced-button"
          type="button"
          onClick={onBackToNormal}
        >
          {t('settings.backToNormal')}
        </button>
      </div>
      <label>
        {t('proxy.url')}
        <input
          value={settings.proxyUrl}
          onChange={(event) => {
            onSettingsChange((current) => ({ ...current, proxyUrl: event.target.value }));
            onProxyHealthStatusChange('idle');
            onProxyHealthMessageChange('');
          }}
          placeholder={t('proxy.urlPlaceholder')}
          spellCheck={false}
        />
      </label>
      <button
        className="secondary-button"
        type="button"
        onClick={onValidateProxyConnection}
        disabled={isChecking}
      >
        {isChecking ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
        {isChecking ? t('proxy.validating') : t('proxy.validate')}
      </button>
      <button
        className="secondary-button"
        type="button"
        onClick={() => {
          onSettingsChange((current) => ({ ...current, proxyUrl: '' }));
          onProxyHealthStatusChange('idle');
          onProxyHealthMessageChange(t('proxy.defaultRestored'));
        }}
        disabled={!settings.proxyUrl.trim()}
      >
        {t('proxy.restoreDefault')}
      </button>
      {proxyValidationText && (
        <div
          className={`proxy-validation-result ${proxyHealthStatus === 'error' ? 'danger' : ''}`}
          aria-live="polite"
        >
          {proxyValidationText}
        </div>
      )}
    </div>
  );
}
