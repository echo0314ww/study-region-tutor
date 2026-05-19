import { Loader2, RefreshCw } from 'lucide-react';
import type {
  ApiConnectionMode,
  ApiModeSetting,
  ApiProviderOption,
  ModelOption,
  ReasoningEffortSetting,
  TutorSettings
} from '../../../shared/types';
import { CUSTOM_MODEL_VALUE, MODEL_PLACEHOLDER_VALUE } from '../constants';
import { useTranslation } from '../i18n';

export interface ReasoningOption {
  value: ReasoningEffortSetting;
  label: string;
}

export interface ApiConnectionSectionProps {
  settings: TutorSettings;
  apiProviders: ApiProviderOption[];
  modelOptions: ModelOption[];
  modelListError: string;
  isModelListLoading: boolean;
  isProxyConnection: boolean;
  isDirectSetupUnavailable: boolean;
  localEnvPath: string;
  hasProxyToken: boolean;
  proxyHealthStatus: 'idle' | 'checking' | 'success' | 'error';
  proxyHealthText: string;
  modelSelectValue: string;
  modelStatusText: string;
  reasoningSelectValue: ReasoningEffortSetting;
  reasoningStatusText: string;
  reasoningOptions: readonly ReasoningOption[];
  onSelectApiConnectionMode: (mode: ApiConnectionMode) => void;
  onSelectApiProvider: (providerId: string) => void;
  onSettingsChange: (updater: (current: TutorSettings) => TutorSettings) => void;
  onIsModelCustomChange: (isCustom: boolean) => void;
  onRefreshApiProviders: () => void;
  onLoadModels: () => void;
}

/**
 * The API connection block on the Settings basic tab: connection mode picker,
 * proxy summary + token input + refresh (proxy mode), direct-setup guide
 * (when no env.local), provider/model/reasoning pickers. Statuses and
 * derived strings are computed by the parent and forwarded as props.
 */
export function ApiConnectionSection({
  settings,
  apiProviders,
  modelOptions,
  modelListError,
  isModelListLoading,
  isProxyConnection,
  isDirectSetupUnavailable,
  localEnvPath,
  hasProxyToken,
  proxyHealthStatus,
  proxyHealthText,
  modelSelectValue,
  modelStatusText,
  reasoningSelectValue,
  reasoningStatusText,
  reasoningOptions,
  onSelectApiConnectionMode,
  onSelectApiProvider,
  onSettingsChange,
  onIsModelCustomChange,
  onRefreshApiProviders,
  onLoadModels
}: ApiConnectionSectionProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <>
      <label>
        {t('settings.apiConnection')}
        <select
          value={settings.apiConnectionMode}
          onChange={(event) => onSelectApiConnectionMode(event.target.value as ApiConnectionMode)}
        >
          <option value="direct">{t('settings.apiConnection.direct')}</option>
          <option value="proxy">{t('settings.apiConnection.proxy')}</option>
        </select>
        <span className="model-status">
          {isProxyConnection ? t('settings.apiConnection.proxyDesc') : t('settings.apiConnection.directDesc')}
        </span>
      </label>
      {isDirectSetupUnavailable ? (
        <div className="direct-setup-guide" aria-live="polite">
          <strong>{t('directSetup.title')}</strong>
          <span>{t('directSetup.desc')}</span>
          <div className="direct-setup-path">
            <span>{t('directSetup.createFile')}</span>
            <code>{localEnvPath}</code>
          </div>
          <div className="direct-setup-path">
            <span>{t('directSetup.minFields')}</span>
            <code>{t('directSetup.baseUrlExample')}</code>
            <code>{t('directSetup.apiKeyExample')}</code>
          </div>
          <span>{t('directSetup.afterSave')}</span>
        </div>
      ) : (
        <>
          {isProxyConnection && (
            <>
              <div className={`proxy-summary ${proxyHealthStatus === 'error' ? 'danger' : ''}`}>
                <strong>{t('proxy.url')}</strong>
                <span>{proxyHealthText}</span>
              </div>
              <label>
                {t('proxy.token')}
                <input
                  type="password"
                  value={settings.proxyToken}
                  onChange={(event) =>
                    onSettingsChange((current) => ({ ...current, proxyToken: event.target.value }))
                  }
                  placeholder={t('proxy.tokenPlaceholder')}
                  autoComplete="off"
                  spellCheck={false}
                />
                <span className="model-status">
                  {settings.proxyToken.trim()
                    ? t('proxy.tokenCurrent')
                    : hasProxyToken
                      ? t('proxy.tokenSaved')
                      : t('proxy.tokenNeeded')}
                </span>
              </label>
              <button
                className="secondary-button"
                type="button"
                onClick={onRefreshApiProviders}
                disabled={isModelListLoading}
              >
                {isModelListLoading ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
                {t('settings.apiProvider.refreshProxy')}
              </button>
            </>
          )}
          <label>
            {t('settings.apiProvider')}
            <select value={settings.providerId} onChange={(event) => onSelectApiProvider(event.target.value)}>
              {apiProviders.length === 0 && (
                <option value="">
                  {isProxyConnection ? t('settings.apiProvider.selectFirst') : t('settings.apiProvider.manual')}
                </option>
              )}
              {!isProxyConnection && apiProviders.length > 0 && (
                <option value="">{t('settings.apiProvider.manualAlt')}</option>
              )}
              {apiProviders.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.isDefault ? t('wizard.providerDefault', { name: provider.name }) : provider.name}
                </option>
              ))}
            </select>
          </label>
          {!isProxyConnection && (
            <label>
              {t('settings.apiMode')}
              <select
                value={settings.apiMode}
                onChange={(event) =>
                  onSettingsChange((current) => ({ ...current, apiMode: event.target.value as ApiModeSetting }))
                }
              >
                <option value="env">{t('settings.apiMode.env')}</option>
                <option value="chat-completions">{t('settings.apiMode.chatCompletions')}</option>
                <option value="responses">{t('settings.apiMode.responses')}</option>
              </select>
            </label>
          )}
          <label>
            {t('settings.model')}
            <div className="model-picker">
              <select
                value={modelSelectValue}
                onChange={(event) => {
                  const value = event.target.value;

                  if (value === CUSTOM_MODEL_VALUE) {
                    onIsModelCustomChange(true);
                    onSettingsChange((current) => ({ ...current, model: current.model || '' }));
                    return;
                  }

                  if (value === MODEL_PLACEHOLDER_VALUE) {
                    onIsModelCustomChange(false);
                    onSettingsChange((current) => ({ ...current, model: '' }));
                    return;
                  }

                  onIsModelCustomChange(false);
                  onSettingsChange((current) => ({ ...current, model: value }));
                }}
              >
                <option value={MODEL_PLACEHOLDER_VALUE} disabled>
                  {t('settings.model.select')}
                </option>
                {modelOptions.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.ownedBy ? `${model.id} · ${model.ownedBy}` : model.id}
                  </option>
                ))}
                <option value={CUSTOM_MODEL_VALUE}>{t('settings.model.custom')}</option>
              </select>
              <button
                className="icon-button"
                type="button"
                onClick={onLoadModels}
                disabled={isModelListLoading}
                title={t('settings.model.refresh')}
                aria-label={t('settings.model.refresh')}
              >
                {isModelListLoading ? <Loader2 size={18} className="spin" /> : <RefreshCw size={18} />}
              </button>
            </div>
            {modelSelectValue === CUSTOM_MODEL_VALUE && (
              <input
                value={settings.model}
                onChange={(event) =>
                  onSettingsChange((current) => ({ ...current, model: event.target.value }))
                }
                placeholder={t('settings.model.customPlaceholder')}
                spellCheck={false}
              />
            )}
            <span className={`model-status ${modelListError ? 'danger' : ''}`}>{modelStatusText}</span>
          </label>
          <label>
            {t('settings.reasoning')}
            <select
              value={reasoningSelectValue}
              onChange={(event) =>
                onSettingsChange((current) => ({
                  ...current,
                  reasoningEffort: event.target.value as ReasoningEffortSetting
                }))
              }
            >
              {reasoningOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <span className="model-status">{reasoningStatusText}</span>
          </label>
        </>
      )}
    </>
  );
}
