import {
  BarChart2,
  BookOpen,
  Info,
  Settings,
  Wand2,
  Wrench,
  X
} from 'lucide-react';
import type { PointerEvent, RefObject } from 'react';
import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import type {
  ApiConnectionMode,
  ApiProviderOption,
  ApiRuntimeDefaults,
  DiagnosticResult,
  ModelOption,
  StudyLibraryExportFormat,
  TutorSettings,
  UpdateStatusEvent
} from '../../../shared/types';
import type {
  FloatingPosition,
  GuideKind,
  ProxyHealthStatus,
  SettingsView,
  StudyItem,
  StudyItemPatch,
  StudyReviewGrade
} from '../uiTypes';
import { BUILT_IN_PROXY_URL, CUSTOM_MODEL_VALUE, MODEL_PLACEHOLDER_VALUE } from '../constants';
import { normalizeReasoningEffort, reasoningHelpText, reasoningOptionsFor } from '../../../shared/reasoning';
import { hasDirectApiConfig, shortcutBindings } from '../uiUtils';
import type { MessageKey } from '../i18n/types';
import { useTranslation } from '../i18n';
import { useFocusTrap } from '../useFocusTrap';
import { ApiConnectionSection } from './ApiConnectionSection';
import { AppearanceSection } from './AppearanceSection';
import { DiagnosticsBox } from './DiagnosticsBox';
import { InputModeSection } from './InputModeSection';
import { ProxyAdvancedSection } from './ProxyAdvancedSection';
import { ShortcutSettingsBox } from './ShortcutSettingsBox';
import { ToolsTab } from './ToolsTab';
import { UpdateBox } from './UpdateBox';

const DashboardPanel = lazy(() =>
  import('./DashboardPanel').then((module) => ({ default: module.DashboardPanel }))
);
const HistoryPanel = lazy(() =>
  import('./HistoryPanel').then((module) => ({ default: module.HistoryPanel }))
);

export interface SettingsPanelProps {
  settingsPanelRef: RefObject<HTMLElement | null>;
  settings: TutorSettings;
  settingsView: SettingsView;
  apiDefaults: ApiRuntimeDefaults | null;
  apiProviders: ApiProviderOption[];
  modelOptions: ModelOption[];
  modelListError: string;
  isModelListLoading: boolean;
  isModelCustom: boolean;
  proxyHealthStatus: ProxyHealthStatus;
  proxyHealthMessage: string;
  appVersion: string;
  updateStatus: UpdateStatusEvent;
  diagnosticResult: DiagnosticResult | null;
  diagnosticError: string;
  isDiagnosticsRunning: boolean;
  studyItems: StudyItem[];
  settingsPanelPosition: FloatingPosition | null;
  onSettingsChange: (updater: (current: TutorSettings) => TutorSettings) => void;
  onSettingsViewChange: (view: SettingsView) => void;
  onProxyHealthStatusChange: (status: ProxyHealthStatus) => void;
  onProxyHealthMessageChange: (message: string) => void;
  onIsModelCustomChange: (custom: boolean) => void;
  onClose: () => void;
  onSelectApiConnectionMode: (mode: ApiConnectionMode) => void;
  onSelectApiProvider: (providerId: string) => void;
  onRefreshApiProviders: () => void;
  onLoadModels: () => void;
  onValidateProxyConnection: () => void;
  onRunDiagnostics: (deepCheck?: boolean) => void;
  onCopyDiagnosticReport: (text: string) => void;
  onOpenSetupWizard: () => void;
  onRestoreStudyItem: (item: StudyItem) => void;
  onUpdateStudyItem: (id: string, patch: StudyItemPatch) => void;
  onReviewStudyItem: (id: string, grade: StudyReviewGrade) => void;
  onDeleteStudyItem: (id: string) => void;
  onClearStudyItems: () => void;
  onReplaceStudyItems: (items: StudyItem[]) => void;
  onExportStudyItems: (format: StudyLibraryExportFormat, items: StudyItem[]) => void;
  studyLibraryExportStatus: string;
  onOpenGuide: (kind: GuideKind) => void;
  onDragPointerDown: (event: PointerEvent) => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
}

type SettingsTab = 'basic' | 'library' | 'dashboard' | 'tools' | 'about';

const TAB_ICONS: Record<SettingsTab, typeof Settings> = {
  basic: Settings,
  library: BookOpen,
  dashboard: BarChart2,
  tools: Wrench,
  about: Info
};

const TAB_KEYS: SettingsTab[] = ['basic', 'library', 'dashboard', 'tools', 'about'];

const TAB_I18N_KEYS: Record<SettingsTab, MessageKey> = {
  basic: 'settings.tab.basic',
  library: 'settings.tab.library',
  dashboard: 'settings.tab.dashboard',
  tools: 'settings.tab.tools',
  about: 'settings.tab.about'
};

function tabForView(view: SettingsView): SettingsTab {
  if (view === 'history') return 'library';
  if (view === 'dashboard') return 'dashboard';
  if (view === 'eval' || view === 'promptTemplates' || view === 'providerGenerator' || view === 'proxyAdmin') return 'tools';
  if (view === 'setupGuide') return 'about';
  return 'basic';
}

function viewForTab(tab: SettingsTab): SettingsView {
  switch (tab) {
    case 'library': return 'history';
    case 'dashboard': return 'dashboard';
    case 'tools': return 'eval';
    case 'about': return 'normal';
    default: return 'normal';
  }
}

function SettingsContentFallback(): JSX.Element {
  const { t } = useTranslation();

  return <div className="empty-state" aria-live="polite">{t('app.loading')}</div>;
}

export function SettingsPanel({
  settingsPanelRef,
  settings,
  settingsView,
  apiDefaults,
  apiProviders,
  modelOptions,
  modelListError,
  isModelListLoading,
  isModelCustom,
  proxyHealthStatus,
  proxyHealthMessage,
  appVersion,
  updateStatus,
  diagnosticResult,
  diagnosticError,
  isDiagnosticsRunning,
  studyItems,
  settingsPanelPosition,
  onSettingsChange,
  onSettingsViewChange,
  onProxyHealthStatusChange,
  onProxyHealthMessageChange,
  onIsModelCustomChange,
  onClose,
  onSelectApiConnectionMode,
  onSelectApiProvider,
  onRefreshApiProviders,
  onLoadModels,
  onValidateProxyConnection,
  onRunDiagnostics,
  onCopyDiagnosticReport,
  onOpenSetupWizard,
  onRestoreStudyItem,
  onUpdateStudyItem,
  onReviewStudyItem,
  onDeleteStudyItem,
  onClearStudyItems,
  onReplaceStudyItems,
  onExportStudyItems,
  studyLibraryExportStatus,
  onOpenGuide,
  onDragPointerDown,
  onPointerEnter,
  onPointerLeave
}: SettingsPanelProps): JSX.Element {
  const { t } = useTranslation();
  const trapRef = useFocusTrap<HTMLElement>();
  const [activeTab, setActiveTab] = useState<SettingsTab>(() => tabForView(settingsView));
  const isProxyConnection = settings.apiConnectionMode === 'proxy';
  const manualProxyUrl = settings.proxyUrl.trim();
  const currentProxyUrl = manualProxyUrl || BUILT_IN_PROXY_URL || apiDefaults?.proxyUrl || '';
  const isBuiltInProxyUrlActive = Boolean(!manualProxyUrl && BUILT_IN_PROXY_URL && currentProxyUrl === BUILT_IN_PROXY_URL);
  const hasProxyToken = Boolean(settings.proxyToken.trim()) || Boolean(apiDefaults?.hasProxyToken);
  const localEnvPath = apiDefaults?.localEnvPath || '%APPDATA%\\study-region-tutor\\.env.local';
  const isDirectSetupUnavailable = Boolean(
    !isProxyConnection && (modelListError || (apiDefaults && !hasDirectApiConfig(apiDefaults)))
  );
  const currentProvider = useMemo(() => {
    if (settings.providerId.trim()) {
      return apiProviders.find((provider) => provider.id === settings.providerId);
    }

    return apiProviders.find((provider) => provider.isDefault) || apiProviders[0];
  }, [apiProviders, settings.providerId]);
  const currentProviderType = currentProvider?.apiProviderType || 'openai-compatible';
  const reasoningOptions = useMemo(
    () => reasoningOptionsFor(currentProviderType, settings.model),
    [currentProviderType, settings.model]
  );
  const reasoningSelectValue = normalizeReasoningEffort(settings.reasoningEffort, currentProviderType, settings.model);
  const reasoningStatusText = reasoningHelpText(currentProviderType, settings.model);
  const activeShortcuts = useMemo(() => shortcutBindings(settings), [settings]);
  const shortcutConflictKeys = useMemo(() => {
    const counts = new Map<string, number>();

    for (const shortcut of activeShortcuts) {
      const key = shortcut.key.trim();

      if (shortcut.enabled && key) {
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }

    return new Set(
      [...counts.entries()]
        .filter(([, count]) => count > 1)
        .map(([key]) => key)
    );
  }, [activeShortcuts]);

  const modelIds = useMemo(() => new Set(modelOptions.map((model) => model.id)), [modelOptions]);

  useEffect(() => {
    const trimmed = settings.model.trim();
    if (trimmed && modelIds.size > 0 && !modelIds.has(trimmed) && !isModelCustom) {
      onIsModelCustomChange(true);
    }
  }, [settings.model, modelIds, isModelCustom, onIsModelCustomChange]);

  const modelSelectValue = isModelCustom
    ? CUSTOM_MODEL_VALUE
    : settings.model.trim()
    ? modelIds.has(settings.model.trim())
      ? settings.model.trim()
      : CUSTOM_MODEL_VALUE
    : MODEL_PLACEHOLDER_VALUE;
  const modelStatusText = isModelListLoading
    ? t('settings.model.loading')
    : modelListError || (modelOptions.length > 0 ? t('settings.model.loaded', { count: modelOptions.length }) : t('settings.model.notLoaded'));

  const proxyHealthText = useMemo(() => {
    const proxyKind = isBuiltInProxyUrlActive ? t('proxy.url') : t('proxy.url');

    if (!currentProxyUrl) {
      return t('proxy.health.noUrl');
    }

    if (proxyHealthStatus === 'checking') {
      return t('proxy.health.checking', { proxyKind });
    }

    if (proxyHealthStatus === 'success') {
      return t('proxy.health.success', { proxyKind });
    }

    if (proxyHealthStatus === 'error') {
      return isBuiltInProxyUrlActive
        ? t('proxy.health.errorDefault')
        : t('proxy.health.errorCustom', { reason: proxyHealthMessage || t('settings.advanced') });
    }

    return isBuiltInProxyUrlActive ? t('proxy.health.idleDefault') : t('proxy.health.idleCustom');
  }, [currentProxyUrl, isBuiltInProxyUrlActive, proxyHealthMessage, proxyHealthStatus, t]);

  const proxyValidationText = useMemo(() => {
    const isUsingDefaultProxyUrl = !settings.proxyUrl.trim();

    if (proxyHealthStatus === 'checking') {
      return t('proxy.validation.checking');
    }

    if (proxyHealthStatus === 'success') {
      return isUsingDefaultProxyUrl
        ? t('proxy.validation.successDefault')
        : t('proxy.validation.successCustom');
    }

    if (proxyHealthStatus === 'error') {
      return isUsingDefaultProxyUrl
        ? t('proxy.validation.errorDefault')
        : t('proxy.validation.errorCustom', { reason: proxyHealthMessage ? ` ${proxyHealthMessage}` : '' });
    }

    return proxyHealthMessage;
  }, [proxyHealthMessage, proxyHealthStatus, settings.proxyUrl, t]);

  const handleTabClick = (tab: SettingsTab): void => {
    setActiveTab(tab);
    onSettingsViewChange(viewForTab(tab));
  };
  const setPanelRef = React.useCallback(
    (node: HTMLElement | null) => {
      trapRef.current = node;
      (settingsPanelRef as React.MutableRefObject<HTMLElement | null>).current = node;
    },
    [settingsPanelRef, trapRef]
  );

  return (
    <aside
      ref={setPanelRef}
      className="settings-panel"
      role="dialog"
      aria-modal="true"
      aria-label={t('settings.title')}
      data-interactive="true"
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      style={
        settingsPanelPosition
          ? {
              left: settingsPanelPosition.x,
              top: settingsPanelPosition.y,
              right: 'auto'
            }
          : undefined
      }
    >
      <div className="panel-header" onPointerDown={onDragPointerDown}>
        <div className="settings-title-row">
          <strong>{t('settings.title')}</strong>
        </div>
        <button
          className="icon-button ghost"
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={onClose}
          title={t('app.close')}
          aria-label={t('app.close')}
        >
          <X size={18} />
        </button>
      </div>

      <div className="settings-tab-bar" role="tablist">
        {TAB_KEYS.map((tab) => {
          const Icon = TAB_ICONS[tab];
          return (
            <button
              key={tab}
              className={`settings-tab${activeTab === tab ? ' active' : ''}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              aria-label={t(TAB_I18N_KEYS[tab])}
              onClick={() => handleTabClick(tab)}
            >
              <Icon size={14} />
              {t(TAB_I18N_KEYS[tab])}
            </button>
          );
        })}
      </div>

      <div className="settings-tab-content" key={activeTab}>
        <Suspense fallback={<SettingsContentFallback />}>
        {activeTab === 'basic' && (settingsView === 'proxyAdvanced' ? (
        <ProxyAdvancedSection
          settings={settings}
          proxyHealthStatus={proxyHealthStatus}
          proxyValidationText={proxyValidationText}
          onSettingsChange={onSettingsChange}
          onBackToNormal={() => onSettingsViewChange('normal')}
          onProxyHealthStatusChange={onProxyHealthStatusChange}
          onProxyHealthMessageChange={onProxyHealthMessageChange}
          onValidateProxyConnection={onValidateProxyConnection}
        />
      ) : (
        <>
          {isProxyConnection && settingsView === 'normal' && (
            <div className="settings-action-row" style={{ marginBottom: 12 }}>
              <button
                className="secondary-button settings-advanced-button"
                type="button"
                onClick={() => {
                  onProxyHealthStatusChange('idle');
                  onProxyHealthMessageChange('');
                  onSettingsViewChange('proxyAdvanced');
                }}
              >
                {t('settings.advanced')}
              </button>
            </div>
          )}
          <ApiConnectionSection
            settings={settings}
            apiProviders={apiProviders}
            modelOptions={modelOptions}
            modelListError={modelListError}
            isModelListLoading={isModelListLoading}
            isProxyConnection={isProxyConnection}
            isDirectSetupUnavailable={isDirectSetupUnavailable}
            localEnvPath={localEnvPath}
            hasProxyToken={hasProxyToken}
            proxyHealthStatus={proxyHealthStatus}
            proxyHealthText={proxyHealthText}
            modelSelectValue={modelSelectValue}
            modelStatusText={modelStatusText}
            reasoningSelectValue={reasoningSelectValue}
            reasoningStatusText={reasoningStatusText}
            reasoningOptions={reasoningOptions}
            onSelectApiConnectionMode={onSelectApiConnectionMode}
            onSelectApiProvider={onSelectApiProvider}
            onSettingsChange={onSettingsChange}
            onIsModelCustomChange={onIsModelCustomChange}
            onRefreshApiProviders={onRefreshApiProviders}
            onLoadModels={onLoadModels}
          />

          <div className="settings-section">
            <div className="settings-section-title">{t('settings.inputMode')}</div>
            <InputModeSection settings={settings} onSettingsChange={onSettingsChange} />
          </div>

          <AppearanceSection settings={settings} onSettingsChange={onSettingsChange} />
        </>
      ))}

        {activeTab === 'library' && (
          <HistoryPanel
            studyItems={studyItems}
            appVersion={appVersion}
            onRestore={onRestoreStudyItem}
            onUpdate={onUpdateStudyItem}
            onReview={onReviewStudyItem}
            onDelete={onDeleteStudyItem}
            onClear={onClearStudyItems}
            onExport={onExportStudyItems}
            onReplaceItems={onReplaceStudyItems}
            exportStatus={studyLibraryExportStatus}
          />
        )}

        {activeTab === 'dashboard' && (
          <DashboardPanel studyItems={studyItems} />
        )}

        {activeTab === 'tools' && (
          <ToolsTab
            settings={settings}
            apiDefaults={apiDefaults}
            apiProviders={apiProviders}
            modelOptions={modelOptions}
            currentProxyUrl={currentProxyUrl}
            proxyHealthStatus={proxyHealthStatus}
            proxyHealthMessage={proxyHealthMessage}
            settingsView={settingsView}
            onSettingsViewChange={onSettingsViewChange}
            onSettingsChange={onSettingsChange}
            onValidateProxyConnection={onValidateProxyConnection}
            onCopy={onCopyDiagnosticReport}
          />
        )}

        {activeTab === 'about' && (
          <>
            <UpdateBox updateStatus={updateStatus} appVersion={appVersion} />
            <DiagnosticsBox
              diagnosticResult={diagnosticResult}
              diagnosticError={diagnosticError}
              isDiagnosticsRunning={isDiagnosticsRunning}
              onRunDiagnostics={onRunDiagnostics}
              onCopyDiagnosticReport={onCopyDiagnosticReport}
            />
            <ShortcutSettingsBox
              activeShortcuts={activeShortcuts}
              shortcutConflictKeys={shortcutConflictKeys}
              onSettingsChange={onSettingsChange}
            />
            <div className="settings-guide-row">
              <button className="secondary-button" type="button" onClick={onOpenSetupWizard}>
                <Wand2 size={16} />
                {t('settings.wizard')}
              </button>
              <button className="secondary-button" type="button" onClick={() => onOpenGuide('product')}>
                {t('settings.productGuide')}
              </button>
              <button className="secondary-button" type="button" onClick={() => onOpenGuide('release')}>
                {t('settings.releaseGuide')}
              </button>
              <button className="secondary-button" type="button" onClick={() => onOpenGuide('history')}>
                {t('settings.historyGuide')}
              </button>
            </div>
          </>
        )}
        </Suspense>
      </div>
    </aside>
  );
}
