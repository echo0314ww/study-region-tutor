import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ApiConnectionMode,
  ApiProviderOption,
  ApiRuntimeDefaults,
  ModelOption,
  TutorSettings
} from '../../../shared/types';
import type { ProxyHealthStatus, SettingsView } from '../uiTypes';
import {
  BUILT_IN_PROXY_URL,
  DEFAULT_SETTINGS,
  PROXY_TOKEN_INVALID_MESSAGE
} from '../constants';
import {
  cleanProxyTokenInvalidMessage,
  hasSelectedDirectApiConfig,
  isProxyTokenInvalidMessage,
  savePersistedSettings,
  settingsWithApiDefaults,
  settingsWithEffectiveProxyUrl,
  settingsWithPersistedUserSettings
} from '../uiUtils';
import { translateMessage } from '../i18n';

export interface UseApiSettingsReturn {
  settings: TutorSettings;
  setSettings: React.Dispatch<React.SetStateAction<TutorSettings>>;
  modelOptions: ModelOption[];
  modelListError: string;
  isModelListLoading: boolean;
  isModelCustom: boolean;
  setIsModelCustom: React.Dispatch<React.SetStateAction<boolean>>;
  apiDefaults: ApiRuntimeDefaults | null;
  apiProviders: ApiProviderOption[];
  settingsView: SettingsView;
  setSettingsView: React.Dispatch<React.SetStateAction<SettingsView>>;
  isSetupWizardOpen: boolean;
  setIsSetupWizardOpen: React.Dispatch<React.SetStateAction<boolean>>;
  hasInitializedSettings: boolean;
  proxyHealthStatus: ProxyHealthStatus;
  setProxyHealthStatus: React.Dispatch<React.SetStateAction<ProxyHealthStatus>>;
  proxyHealthMessage: string;
  setProxyHealthMessage: React.Dispatch<React.SetStateAction<string>>;
  appVersion: string;
  currentProxyUrl: string;
  isProxyConnection: boolean;
  canCompleteSetupWizard: boolean;
  loadModels: (sourceSettings: TutorSettings, fallbackProxyUrl?: string) => Promise<void>;
  refreshApiProviders: (sourceSettings: TutorSettings, fallbackProxyUrl?: string) => Promise<void>;
  selectApiConnectionMode: (mode: ApiConnectionMode) => void;
  selectApiProvider: (providerId: string) => void;
  validateProxyConnection: (proxyUrl?: string) => Promise<void>;
  addProviderSwitchHint: (message: string) => string;
  clearSavedProxyTokenState: (message?: string) => void;
  proxyHealthRequestIdRef: React.MutableRefObject<number>;
}

export function useApiSettings(): UseApiSettingsReturn {
  const [settings, setSettings] = useState<TutorSettings>(() => settingsWithPersistedUserSettings(DEFAULT_SETTINGS));
  const [modelOptions, setModelOptions] = useState<ModelOption[]>([]);
  const [modelListError, setModelListError] = useState('');
  const [isModelListLoading, setIsModelListLoading] = useState(false);
  const [isModelCustom, setIsModelCustom] = useState(false);
  const [apiDefaults, setApiDefaults] = useState<ApiRuntimeDefaults | null>(null);
  const [apiProviders, setApiProviders] = useState<ApiProviderOption[]>([]);
  const [settingsView, setSettingsView] = useState<SettingsView>('normal');
  const [isSetupWizardOpen, setIsSetupWizardOpen] = useState(false);
  const [hasInitializedSettings, setHasInitializedSettings] = useState(false);
  const [proxyHealthStatus, setProxyHealthStatus] = useState<ProxyHealthStatus>('idle');
  const [proxyHealthMessage, setProxyHealthMessage] = useState('');
  const [appVersion, setAppVersion] = useState('');

  const modelRequestIdRef = useRef(0);
  const proxyHealthRequestIdRef = useRef(0);
  const isModelCustomRef = useRef(false);
  const apiDefaultsRef = useRef<ApiRuntimeDefaults | null>(null);
  const saveSettingsTimerRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    isModelCustomRef.current = isModelCustom;
  }, [isModelCustom]);

  useEffect(() => {
    apiDefaultsRef.current = apiDefaults;
  }, [apiDefaults]);

  useEffect(() => {
    if (saveSettingsTimerRef.current !== undefined) {
      window.clearTimeout(saveSettingsTimerRef.current);
    }

    saveSettingsTimerRef.current = window.setTimeout(() => {
      saveSettingsTimerRef.current = undefined;
      savePersistedSettings(settings);
    }, 250);

    return () => {
      if (saveSettingsTimerRef.current !== undefined) {
        window.clearTimeout(saveSettingsTimerRef.current);
        saveSettingsTimerRef.current = undefined;
      }
    };
  }, [settings]);

  useEffect(() => {
    const onBeforeUnload = (): void => {
      if (saveSettingsTimerRef.current !== undefined) {
        window.clearTimeout(saveSettingsTimerRef.current);
        saveSettingsTimerRef.current = undefined;
        savePersistedSettings(settings);
      }
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [settings]);

  const isProxyConnection = settings.apiConnectionMode === 'proxy';
  const manualProxyUrl = settings.proxyUrl.trim();
  const currentProxyUrl = manualProxyUrl || BUILT_IN_PROXY_URL || apiDefaults?.proxyUrl || '';
  const canCompleteSetupWizard =
    Boolean(settings.model.trim()) &&
    (isProxyConnection
      ? Boolean(currentProxyUrl.trim()) && (Boolean(settings.proxyToken.trim()) || Boolean(apiDefaults?.hasProxyToken))
      : hasSelectedDirectApiConfig(apiDefaults, settings.providerId));

  const clearSavedProxyTokenState = useCallback((message = PROXY_TOKEN_INVALID_MESSAGE): void => {
    const cleaned = cleanProxyTokenInvalidMessage(message) || PROXY_TOKEN_INVALID_MESSAGE;
    setSettings((current) => ({ ...current, proxyToken: '' }));
    setApiProviders([]);
    setModelOptions([]);
    setModelListError(cleaned);

    void window.studyTutor
      .clearProxyToken()
      .then((defaults) => setApiDefaults(defaults))
      .catch(() => {
        setApiDefaults((current) => (current ? { ...current, hasProxyToken: false } : current));
      });
  }, []);

  const loadModels = useCallback(
    async (sourceSettings: TutorSettings, fallbackProxyUrl = apiDefaultsRef.current?.proxyUrl || ''): Promise<void> => {
      const requestId = modelRequestIdRef.current + 1;
      modelRequestIdRef.current = requestId;
      setIsModelListLoading(true);
      setModelListError('');

      try {
        const response = await window.studyTutor.listModels(settingsWithEffectiveProxyUrl(sourceSettings, fallbackProxyUrl));

        if (modelRequestIdRef.current !== requestId) {
          return;
        }

        setModelOptions(response.models);

        if (response.models.length === 0) {
          setModelListError(translateMessage(sourceSettings.language, 'api.errors.modelListEmpty'));
        } else if (!isModelCustomRef.current) {
          const firstModelId = response.models[0]?.id;

          setSettings((current) =>
            !firstModelId || response.models.some((model) => model.id === current.model.trim())
              ? current
              : { ...current, model: firstModelId }
          );
        }
      } catch (caught) {
        if (modelRequestIdRef.current !== requestId) {
          return;
        }

        const message = caught instanceof Error ? caught.message : String(caught);

        if (isProxyTokenInvalidMessage(message)) {
          clearSavedProxyTokenState(message);
          return;
        }

        setModelOptions([]);
        setModelListError(message || translateMessage(sourceSettings.language, 'api.errors.modelListFailed'));
      } finally {
        if (modelRequestIdRef.current === requestId) {
          setIsModelListLoading(false);
        }
      }
    },
    [clearSavedProxyTokenState]
  );

  const refreshApiProviders = useCallback(
    async (sourceSettings: TutorSettings, fallbackProxyUrl = apiDefaultsRef.current?.proxyUrl || ''): Promise<void> => {
      setModelListError('');

      try {
        const providers = await window.studyTutor.listApiProviders(settingsWithEffectiveProxyUrl(sourceSettings, fallbackProxyUrl));
        const enteredProxyToken = sourceSettings.proxyToken.trim();
        let shouldClearEnteredProxyToken = false;

        if (sourceSettings.apiConnectionMode === 'proxy' && enteredProxyToken) {
          try {
            const defaults = await window.studyTutor.saveProxyToken(enteredProxyToken);
            setApiDefaults(defaults);
            shouldClearEnteredProxyToken = true;
          } catch {
            shouldClearEnteredProxyToken = false;
          }
        }

        const currentProvider = providers.find((provider) => provider.id === sourceSettings.providerId);
        const defaultProvider = providers.find((provider) => provider.isDefault) || providers[0];
        const nextProvider = currentProvider || defaultProvider;
        const nextSettings: TutorSettings = {
          ...sourceSettings,
          proxyToken: shouldClearEnteredProxyToken ? '' : sourceSettings.proxyToken,
          providerId: nextProvider?.id || '',
          model: '',
          apiBaseUrl:
            sourceSettings.apiConnectionMode === 'direct' && nextProvider
              ? nextProvider.baseUrl
              : sourceSettings.apiBaseUrl,
          apiMode:
            sourceSettings.apiConnectionMode === 'direct' && nextProvider ? 'env' : sourceSettings.apiMode
        };

        setApiProviders(providers);
        setIsModelCustom(false);
        setModelOptions([]);
        setSettings(nextSettings);

        if (nextSettings.providerId || nextSettings.apiConnectionMode === 'direct') {
          void loadModels(nextSettings, fallbackProxyUrl);
        }
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : String(caught);

        if (isProxyTokenInvalidMessage(message)) {
          clearSavedProxyTokenState(message);
          return;
        }

        setApiProviders([]);
        setModelOptions([]);
        setModelListError(message || translateMessage(sourceSettings.language, 'api.errors.providerListFailed'));
      }
    },
    [clearSavedProxyTokenState, loadModels]
  );

  const addProviderSwitchHint = useCallback(
    (message: string): string => {
      const provider = apiProviders.find((item) => item.id === settings.providerId);

      if (!provider || apiProviders.length < 2 || message.includes('切换到其他 API') || message.includes('switch to a different provider')) {
        return message;
      }

      return [
        message,
        '',
        translateMessage(settings.language, 'api.errors.providerSwitchHint', { provider: provider.name })
      ].join('\n');
    },
    [apiProviders, settings.language, settings.providerId]
  );

  const validateProxyConnection = useCallback(
    async (proxyUrl = currentProxyUrl): Promise<void> => {
      if (!proxyUrl) {
        proxyHealthRequestIdRef.current += 1;
        setProxyHealthStatus('error');
        setProxyHealthMessage(translateMessage(settings.language, 'api.errors.proxyNotConfigured'));
        return;
      }

      const requestId = proxyHealthRequestIdRef.current + 1;
      proxyHealthRequestIdRef.current = requestId;
      setProxyHealthStatus('checking');
      setProxyHealthMessage('');

      try {
        const health = await window.studyTutor.checkProxyHealth(proxyUrl);

        if (proxyHealthRequestIdRef.current !== requestId) {
          return;
        }

        setProxyHealthStatus(health.ok ? 'success' : 'error');
        setProxyHealthMessage(health.message);
      } catch (caught) {
        if (proxyHealthRequestIdRef.current !== requestId) {
          return;
        }

        setProxyHealthStatus('error');
        setProxyHealthMessage(caught instanceof Error ? caught.message : String(caught));
      }
    },
    [currentProxyUrl, settings.language]
  );

  const selectApiConnectionMode = useCallback(
    (apiConnectionMode: ApiConnectionMode): void => {
      const nextSettings: TutorSettings = {
        ...settings,
        apiConnectionMode,
        providerId: '',
        model: '',
        proxyUrl: settings.proxyUrl
      };

      setIsModelCustom(false);
      setModelOptions([]);
      setModelListError('');
      setSettingsView((current) => (apiConnectionMode === 'proxy' ? current : 'normal'));

      if (apiConnectionMode === 'proxy') {
        setSettings(nextSettings);
        void refreshApiProviders(nextSettings);
        return;
      }

      const providers = apiDefaults?.providers || [];
      const defaultProvider = providers.find((provider) => provider.isDefault) || providers[0];
      const directSettings: TutorSettings = {
        ...nextSettings,
        providerId: defaultProvider?.id || '',
        apiBaseUrl: defaultProvider?.baseUrl || apiDefaults?.apiBaseUrl || settings.apiBaseUrl,
        apiMode: defaultProvider ? 'env' : apiDefaults?.apiMode || settings.apiMode
      };

      setApiProviders(providers);
      setSettings(directSettings);

      if (hasSelectedDirectApiConfig(apiDefaults, directSettings.providerId)) {
        void loadModels(directSettings);
      }
    },
    [apiDefaults, loadModels, refreshApiProviders, settings]
  );

  const selectApiProvider = useCallback(
    (providerId: string): void => {
      const provider = apiProviders.find((item) => item.id === providerId);
      const nextSettings: TutorSettings = {
        ...settings,
        providerId,
        model: '',
        apiBaseUrl: provider ? provider.baseUrl : settings.apiBaseUrl,
        apiMode: provider ? 'env' : settings.apiMode
      };

      setIsModelCustom(false);
      setModelOptions([]);
      setSettings(nextSettings);

      if (
        nextSettings.apiConnectionMode === 'proxy' ||
        hasSelectedDirectApiConfig(apiDefaults, nextSettings.providerId)
      ) {
        void loadModels(nextSettings);
      }
    },
    [apiDefaults, apiProviders, loadModels, settings]
  );

  useEffect(() => {
    let isMounted = true;

    const initializeApiSettings = async (): Promise<void> => {
      let sourceSettings = DEFAULT_SETTINGS;

      try {
        const defaults = await window.studyTutor.getApiDefaults();

        if (!isMounted) {
          return;
        }

        apiDefaultsRef.current = defaults;
        setApiDefaults(defaults);
        sourceSettings = settingsWithPersistedUserSettings(settingsWithApiDefaults(defaults));
        setSettings(sourceSettings);

        if (sourceSettings.apiConnectionMode === 'proxy') {
          await refreshApiProviders(sourceSettings, defaults.proxyUrl);
          setHasInitializedSettings(true);
          return;
        }

        setApiProviders(defaults.providers);
        if (!hasSelectedDirectApiConfig(defaults, sourceSettings.providerId)) {
          setHasInitializedSettings(true);
          return;
        }
      } catch (caught) {
        if (!isMounted) {
          return;
        }

        const message = caught instanceof Error ? caught.message : String(caught);
        setModelListError(message || translateMessage(sourceSettings.language, 'api.errors.configFileFailed'));
        setHasInitializedSettings(true);
        return;
      }

      void loadModels(sourceSettings);
      setHasInitializedSettings(true);
    };

    void initializeApiSettings();

    window.studyTutor.getAppVersion().then(setAppVersion).catch(() => {
      setAppVersion('');
    });

    return () => {
      isMounted = false;
    };
  }, [loadModels, refreshApiProviders]);

  useEffect(() => {
    if (!isProxyConnection || settingsView !== 'normal') {
      proxyHealthRequestIdRef.current += 1;
      return;
    }
  }, [isProxyConnection, settingsView]);

  return {
    settings,
    setSettings,
    modelOptions,
    modelListError,
    isModelListLoading,
    isModelCustom,
    setIsModelCustom,
    apiDefaults,
    apiProviders,
    settingsView,
    setSettingsView,
    isSetupWizardOpen,
    setIsSetupWizardOpen,
    hasInitializedSettings,
    proxyHealthStatus,
    setProxyHealthStatus,
    proxyHealthMessage,
    setProxyHealthMessage,
    appVersion,
    currentProxyUrl,
    isProxyConnection,
    canCompleteSetupWizard,
    loadModels,
    refreshApiProviders,
    selectApiConnectionMode,
    selectApiProvider,
    validateProxyConnection,
    addProviderSwitchHint,
    clearSavedProxyTokenState,
    proxyHealthRequestIdRef
  };
}
