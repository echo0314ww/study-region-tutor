import { FileCode2, MessageSquareText, Network } from 'lucide-react';
import { lazy, Suspense } from 'react';
import type {
  ApiProviderOption,
  ApiRuntimeDefaults,
  ModelOption,
  TutorSettings
} from '../../../shared/types';
import type { ProxyHealthStatus, SettingsView } from '../uiTypes';
import { useTranslation } from '../i18n';

const EvalPanel = lazy(() =>
  import('./EvalPanel').then((module) => ({ default: module.EvalPanel }))
);
const PromptTemplatePanel = lazy(() =>
  import('./PromptTemplatePanel').then((module) => ({ default: module.PromptTemplatePanel }))
);
const ProviderConfigGenerator = lazy(() =>
  import('./ProviderConfigGenerator').then((module) => ({ default: module.ProviderConfigGenerator }))
);
const ProxyAdminPanel = lazy(() =>
  import('./ProxyAdminPanel').then((module) => ({ default: module.ProxyAdminPanel }))
);

export interface ToolsTabProps {
  settings: TutorSettings;
  apiDefaults: ApiRuntimeDefaults | null;
  apiProviders: ApiProviderOption[];
  modelOptions: ModelOption[];
  currentProxyUrl: string;
  proxyHealthStatus: ProxyHealthStatus;
  proxyHealthMessage: string;
  settingsView: SettingsView;
  onSettingsViewChange: (view: SettingsView) => void;
  onSettingsChange: (updater: (current: TutorSettings) => TutorSettings) => void;
  onValidateProxyConnection: () => void;
  onCopy: (text: string) => void;
}

/**
 * Tools tab: a single row of pill buttons (Eval / Prompt Templates /
 * Provider Generator / Proxy Admin) that swap the inner sub-panel.
 *
 * Each sub-panel is still lazy-loaded; the choice of which to render is
 * driven by `settingsView`, kept by the parent so back-button behaviour and
 * deep-linking from elsewhere in the app continue to work.
 */
export function ToolsTab({
  settings,
  apiDefaults,
  apiProviders,
  modelOptions,
  currentProxyUrl,
  proxyHealthStatus,
  proxyHealthMessage,
  settingsView,
  onSettingsViewChange,
  onSettingsChange,
  onValidateProxyConnection,
  onCopy
}: ToolsTabProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <>
      <div className="settings-guide-row">
        <button
          className={`secondary-button${settingsView === 'eval' ? ' active' : ''}`}
          type="button"
          onClick={() => onSettingsViewChange('eval')}
        >
          <MessageSquareText size={16} />
          {t('settings.modelEval')}
        </button>
        <button
          className={`secondary-button${settingsView === 'promptTemplates' ? ' active' : ''}`}
          type="button"
          onClick={() => onSettingsViewChange('promptTemplates')}
        >
          <MessageSquareText size={16} />
          {t('settings.promptTemplates')}
        </button>
        <button
          className={`secondary-button${settingsView === 'providerGenerator' ? ' active' : ''}`}
          type="button"
          onClick={() => onSettingsViewChange('providerGenerator')}
        >
          <FileCode2 size={16} />
          {t('settings.providerGenerator')}
        </button>
        <button
          className={`secondary-button${settingsView === 'proxyAdmin' ? ' active' : ''}`}
          type="button"
          onClick={() => onSettingsViewChange('proxyAdmin')}
        >
          <Network size={16} />
          {t('settings.proxyAdmin')}
        </button>
      </div>
      <Suspense fallback={null}>
        {settingsView === 'proxyAdmin' ? (
          <ProxyAdminPanel
            settings={settings}
            apiDefaults={apiDefaults}
            currentProxyUrl={currentProxyUrl}
            proxyHealthStatus={proxyHealthStatus}
            proxyHealthMessage={proxyHealthMessage}
            onValidateProxyConnection={onValidateProxyConnection}
            onCopy={onCopy}
          />
        ) : settingsView === 'providerGenerator' ? (
          <ProviderConfigGenerator onCopy={onCopy} />
        ) : settingsView === 'promptTemplates' ? (
          <PromptTemplatePanel settings={settings} onSettingsChange={onSettingsChange} />
        ) : (
          <EvalPanel
            settings={settings}
            apiProviders={apiProviders}
            modelOptions={modelOptions}
            effectiveProxyUrl={currentProxyUrl}
            onCopy={onCopy}
          />
        )}
      </Suspense>
    </>
  );
}
