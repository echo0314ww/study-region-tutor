// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  useApiSettings,
  type UseApiSettingsReturn
} from '../src/renderer/src/hooks/useApiSettings';
import { stampProxyTokenInvalid } from '../src/shared/errors';
import type { ApiRuntimeDefaults } from '../src/shared/types';

let container: HTMLDivElement;
let root: Root;
const storage = new Map<string, string>();

interface StudyTutorMock {
  getApiDefaults: ReturnType<typeof vi.fn>;
  getAppVersion: ReturnType<typeof vi.fn>;
  listModels: ReturnType<typeof vi.fn>;
  listApiProviders: ReturnType<typeof vi.fn>;
  saveProxyToken: ReturnType<typeof vi.fn>;
  clearProxyToken: ReturnType<typeof vi.fn>;
  checkProxyHealth: ReturnType<typeof vi.fn>;
}

let studyTutor: StudyTutorMock;

function makeDefaults(over: Partial<ApiRuntimeDefaults> = {}): ApiRuntimeDefaults {
  return {
    apiConnectionMode: 'direct',
    providerId: 'openai',
    providers: [
      {
        id: 'openai',
        name: 'OpenAI',
        baseUrl: 'https://api.openai.com/v1',
        hasApiKey: true,
        isDefault: true,
        apiProviderType: 'openai-compatible'
      }
    ],
    apiBaseUrl: 'https://api.openai.com/v1',
    apiMode: 'env',
    hasApiKey: true,
    proxyUrl: 'http://127.0.0.1:8787',
    hasProxyToken: false,
    localEnvPath: '',
    ...over
  };
}

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);

  storage.clear();
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => (storage.has(key) ? storage.get(key)! : null),
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
      removeItem: (key: string) => {
        storage.delete(key);
      },
      clear: () => storage.clear(),
      key: (index: number) => Array.from(storage.keys())[index] ?? null,
      get length() {
        return storage.size;
      }
    }
  });

  studyTutor = {
    getApiDefaults: vi.fn().mockResolvedValue(makeDefaults()),
    getAppVersion: vi.fn().mockResolvedValue('1.4.0'),
    listModels: vi.fn().mockResolvedValue({ models: [] }),
    listApiProviders: vi.fn().mockResolvedValue([]),
    saveProxyToken: vi.fn().mockResolvedValue(makeDefaults({ hasProxyToken: true })),
    clearProxyToken: vi.fn().mockResolvedValue(makeDefaults({ hasProxyToken: false })),
    checkProxyHealth: vi.fn().mockResolvedValue({ ok: true, message: '' })
  };
  Object.assign(window, { studyTutor });
});

afterEach(() => {
  vi.useRealTimers();
  act(() => {
    root.unmount();
  });
  container.remove();
});

function renderHook(): { current: UseApiSettingsReturn } {
  const ref: { current: UseApiSettingsReturn | null } = { current: null };
  function Harness(): null {
    ref.current = useApiSettings();
    return null;
  }
  act(() => {
    root.render(<Harness />);
  });
  if (!ref.current) {
    throw new Error('useApiSettings did not initialise');
  }
  return ref as { current: UseApiSettingsReturn };
}

async function flushAsync(): Promise<void> {
  await act(async () => {
    await flushPromises();
  });
}

async function flushPromises(): Promise<void> {
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
}

describe('useApiSettings', () => {
  it('initial state is direct mode with empty providers', async () => {
    const ref = renderHook();
    expect(ref.current.settings.apiConnectionMode).toBe('direct');
    expect(ref.current.apiProviders).toEqual([]);
    expect(ref.current.apiDefaults).toBeNull();
    expect(ref.current.proxyHealthStatus).toBe('idle');
    expect(ref.current.hasInitializedSettings).toBe(false);

    await flushAsync();
  });

  it('initializes from window.studyTutor.getApiDefaults', async () => {
    const ref = renderHook();
    await flushAsync();
    // wait for the chained loadModels call
    await flushAsync();

    expect(studyTutor.getApiDefaults).toHaveBeenCalledTimes(1);
    expect(ref.current.apiDefaults).not.toBeNull();
    expect(ref.current.hasInitializedSettings).toBe(true);
  });

  it('selectApiConnectionMode("proxy") triggers refreshApiProviders', async () => {
    const ref = renderHook();
    await flushAsync();
    studyTutor.listApiProviders.mockResolvedValueOnce([
      { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', hasApiKey: true, isDefault: true, apiProviderType: 'openai-compatible' }
    ]);

    await act(async () => {
      ref.current.selectApiConnectionMode('proxy');
      await flushAsync();
    });

    expect(ref.current.settings.apiConnectionMode).toBe('proxy');
    expect(studyTutor.listApiProviders).toHaveBeenCalled();
  });

  it('selectApiProvider updates providerId and clears model selection', async () => {
    const ref = renderHook();
    await flushAsync();
    await flushAsync();

    await act(async () => {
      ref.current.selectApiProvider('makelove');
      await flushPromises();
    });
    expect(ref.current.settings.providerId).toBe('makelove');
    expect(ref.current.settings.model).toBe('');
  });

  it('validateProxyConnection reflects success/error from IPC', async () => {
    const ref = renderHook();
    await flushAsync();
    studyTutor.checkProxyHealth.mockResolvedValueOnce({ ok: true, message: '' });

    await act(async () => {
      await ref.current.validateProxyConnection('http://127.0.0.1:8787');
    });
    expect(ref.current.proxyHealthStatus).toBe('success');

    studyTutor.checkProxyHealth.mockResolvedValueOnce({ ok: false, message: 'unreachable' });
    await act(async () => {
      await ref.current.validateProxyConnection('http://127.0.0.1:8787');
    });
    expect(ref.current.proxyHealthStatus).toBe('error');
    expect(ref.current.proxyHealthMessage).toBe('unreachable');
  });

  it('validateProxyConnection sets error when proxyUrl is empty', async () => {
    const ref = renderHook();
    await flushAsync();
    await act(async () => {
      await ref.current.validateProxyConnection('');
    });
    expect(ref.current.proxyHealthStatus).toBe('error');
    expect(ref.current.proxyHealthMessage).toBeTruthy();
  });

  it('clearSavedProxyTokenState calls IPC clearProxyToken and resets list', async () => {
    const ref = renderHook();
    await flushAsync();
    await flushAsync();

    act(() => {
      ref.current.clearSavedProxyTokenState();
    });
    await flushAsync();

    expect(studyTutor.clearProxyToken).toHaveBeenCalledTimes(1);
    expect(ref.current.apiProviders).toEqual([]);
    expect(ref.current.modelOptions).toEqual([]);
    expect(ref.current.modelListError).toBeTruthy();
  });

  it('proxy token-invalid sentinel in loadModels message triggers clearSavedProxyTokenState', async () => {
    const ref = renderHook();
    await flushAsync();

    const stampedMessage = stampProxyTokenInvalid('token expired');
    studyTutor.listModels.mockRejectedValueOnce(new Error(stampedMessage));

    await act(async () => {
      await ref.current.loadModels(ref.current.settings);
    });

    expect(studyTutor.clearProxyToken).toHaveBeenCalled();
    expect(ref.current.modelListError).not.toContain('[E:proxy/token-invalid]');
  });

  it('addProviderSwitchHint appends a hint when multiple providers are available', async () => {
    studyTutor.listApiProviders.mockResolvedValueOnce([
      { id: 'a', name: 'Alpha', baseUrl: 'https://a', hasApiKey: true, isDefault: true, apiProviderType: 'openai-compatible' },
      { id: 'b', name: 'Beta', baseUrl: 'https://b', hasApiKey: true, isDefault: false, apiProviderType: 'openai-compatible' }
    ]);
    const ref = renderHook();
    await flushAsync();
    // Move to proxy mode to populate providers via refreshApiProviders
    await act(async () => {
      ref.current.selectApiConnectionMode('proxy');
      await flushAsync();
    });

    const original = 'API failed';
    const hinted = ref.current.addProviderSwitchHint(original);
    expect(hinted).toContain(original);
    // Either zh "切换到其他 API" or en hint key, just make sure it grew.
    expect(hinted.length).toBeGreaterThan(original.length);
  });

  it('addProviderSwitchHint returns the message unchanged with fewer than 2 providers', async () => {
    const ref = renderHook();
    await flushAsync();
    expect(ref.current.addProviderSwitchHint('plain')).toBe('plain');
  });

  it('canCompleteSetupWizard requires a model in direct mode', async () => {
    const ref = renderHook();
    await flushAsync();
    expect(ref.current.canCompleteSetupWizard).toBe(false);

    act(() => {
      ref.current.setSettings((s) => ({ ...s, model: 'gpt-4' }));
    });
    expect(ref.current.canCompleteSetupWizard).toBe(true);
  });
});
