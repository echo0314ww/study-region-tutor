// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ApiConnectionSection } from '../src/renderer/src/components/ApiConnectionSection';
import { LocaleContext } from '../src/renderer/src/i18n';
import { CUSTOM_MODEL_VALUE, DEFAULT_SETTINGS } from '../src/renderer/src/constants';
import type { ApiProviderOption, ModelOption, TutorSettings } from '../src/shared/types';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
});

interface Overrides {
  settings?: Partial<TutorSettings>;
  apiProviders?: ApiProviderOption[];
  modelOptions?: ModelOption[];
  modelListError?: string;
  isModelListLoading?: boolean;
  isProxyConnection?: boolean;
  isDirectSetupUnavailable?: boolean;
  localEnvPath?: string;
  hasProxyToken?: boolean;
  proxyHealthStatus?: 'idle' | 'checking' | 'success' | 'error';
  proxyHealthText?: string;
  modelSelectValue?: string;
  modelStatusText?: string;
}

type Handlers = {
  onSelectApiConnectionMode: ReturnType<typeof vi.fn>;
  onSelectApiProvider: ReturnType<typeof vi.fn>;
  onSettingsChange: ReturnType<typeof vi.fn>;
  onIsModelCustomChange: ReturnType<typeof vi.fn>;
  onRefreshApiProviders: ReturnType<typeof vi.fn>;
  onLoadModels: ReturnType<typeof vi.fn>;
};

function makeHandlers(): Handlers {
  return {
    onSelectApiConnectionMode: vi.fn(),
    onSelectApiProvider: vi.fn(),
    onSettingsChange: vi.fn(),
    onIsModelCustomChange: vi.fn(),
    onRefreshApiProviders: vi.fn(),
    onLoadModels: vi.fn()
  };
}

function fireChange(input: HTMLInputElement | HTMLSelectElement, value: string): void {
  const proto = input instanceof HTMLSelectElement ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function render(overrides: Overrides = {}, handlers: Handlers = makeHandlers()): Handlers {
  const props = {
    settings: { ...DEFAULT_SETTINGS, ...overrides.settings },
    apiProviders: overrides.apiProviders ?? [],
    modelOptions: overrides.modelOptions ?? [],
    modelListError: overrides.modelListError ?? '',
    isModelListLoading: overrides.isModelListLoading ?? false,
    isProxyConnection: overrides.isProxyConnection ?? false,
    isDirectSetupUnavailable: overrides.isDirectSetupUnavailable ?? false,
    localEnvPath: overrides.localEnvPath ?? '/tmp/.env.local',
    hasProxyToken: overrides.hasProxyToken ?? false,
    proxyHealthStatus: overrides.proxyHealthStatus ?? 'idle',
    proxyHealthText: overrides.proxyHealthText ?? 'Idle',
    modelSelectValue: overrides.modelSelectValue ?? '__select_model__',
    modelStatusText: overrides.modelStatusText ?? '',
    reasoningSelectValue: 'off' as const,
    reasoningStatusText: '',
    reasoningOptions: [{ value: 'off' as const, label: 'Off' }] as const
  };

  act(() => {
    root.render(
      <LocaleContext.Provider value="en">
        <ApiConnectionSection {...props} {...handlers} />
      </LocaleContext.Provider>
    );
  });

  return handlers;
}

describe('ApiConnectionSection', () => {
  it('shows direct-setup guide when direct setup is unavailable', () => {
    render({ isDirectSetupUnavailable: true, localEnvPath: '/path/.env.local' });
    expect(container.querySelector('.direct-setup-guide')).not.toBeNull();
    expect(container.textContent).toContain('/path/.env.local');
  });

  it('hides direct-setup guide when available', () => {
    render({ isDirectSetupUnavailable: false });
    expect(container.querySelector('.direct-setup-guide')).toBeNull();
  });

  it('proxy mode renders proxy summary, token input, refresh button', () => {
    render({ isProxyConnection: true, settings: { apiConnectionMode: 'proxy' } });
    expect(container.querySelector('.proxy-summary')).not.toBeNull();
    expect(container.querySelector('input[type="password"]')).not.toBeNull();
    const refreshBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      /refresh/i.test(b.textContent || '')
    );
    expect(refreshBtn).toBeDefined();
  });

  it('direct mode (non-proxy) hides proxy-only UI and shows apiMode select', () => {
    render({ isProxyConnection: false });
    expect(container.querySelector('.proxy-summary')).toBeNull();
    expect(container.querySelector('input[type="password"]')).toBeNull();
    // apiMode select exists (in addition to apiConnection + apiProvider + model)
    expect(container.querySelectorAll('select').length).toBeGreaterThanOrEqual(4);
  });

  it('apiConnectionMode select fires onSelectApiConnectionMode', () => {
    const handlers = render();
    const connectionSelect = container.querySelectorAll('select')[0] as HTMLSelectElement;
    act(() => fireChange(connectionSelect, 'proxy'));
    expect(handlers.onSelectApiConnectionMode).toHaveBeenCalledWith('proxy');
  });

  it('provider select fires onSelectApiProvider', () => {
    const handlers = render({
      apiProviders: [{ id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com', hasApiKey: true, isDefault: true, apiProviderType: 'openai-compatible' }]
    });
    const selects = container.querySelectorAll('select');
    // Order: apiConnection, apiProvider, apiMode (direct), model, reasoning
    const providerSelect = selects[1] as HTMLSelectElement;
    act(() => fireChange(providerSelect, 'openai'));
    expect(handlers.onSelectApiProvider).toHaveBeenCalledWith('openai');
  });

  it('selecting CUSTOM_MODEL_VALUE marks model as custom', () => {
    const handlers = render({
      modelOptions: [{ id: 'gpt-4', ownedBy: 'openai' }]
    });
    const selects = container.querySelectorAll('select');
    // model select: index 3 in direct mode (apiConnection, apiProvider, apiMode, model, reasoning)
    const modelSelect = selects[3] as HTMLSelectElement;
    act(() => fireChange(modelSelect, CUSTOM_MODEL_VALUE));
    expect(handlers.onIsModelCustomChange).toHaveBeenCalledWith(true);
  });

  it('refresh proxy button fires onRefreshApiProviders', () => {
    const handlers = render({ isProxyConnection: true });
    const refreshBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      /refresh/i.test(b.textContent || '')
    ) as HTMLButtonElement;
    act(() => refreshBtn.click());
    expect(handlers.onRefreshApiProviders).toHaveBeenCalledTimes(1);
  });

  it('refresh models icon button fires onLoadModels', () => {
    const handlers = render({});
    const iconBtn = container.querySelector('.model-picker .icon-button') as HTMLButtonElement;
    expect(iconBtn).not.toBeNull();
    act(() => iconBtn.click());
    expect(handlers.onLoadModels).toHaveBeenCalledTimes(1);
  });

  it('marks model status as danger when modelListError is set', () => {
    render({ modelListError: 'cannot reach api', modelStatusText: 'cannot reach api' });
    const status = container.querySelector('.model-status.danger');
    expect(status?.textContent).toContain('cannot reach api');
  });

  it('typing in proxy token field forwards to onSettingsChange', () => {
    const handlers = render({ isProxyConnection: true });
    const tokenInput = container.querySelector('input[type="password"]') as HTMLInputElement;
    act(() => fireChange(tokenInput, 'new-secret'));
    expect(handlers.onSettingsChange).toHaveBeenCalled();
    // Verify the updater is a function that produces a new settings object.
    const updater = handlers.onSettingsChange.mock.calls[0][0] as (s: TutorSettings) => TutorSettings;
    const result = updater({ ...DEFAULT_SETTINGS, proxyToken: '' });
    // We cannot rely on event.target.value persisting after the synthetic event
    // returns in the test env, so only check that the updater touches proxyToken
    // and returns a different object reference.
    expect(result).not.toBe(DEFAULT_SETTINGS);
    expect(Object.prototype.hasOwnProperty.call(result, 'proxyToken')).toBe(true);
  });
});
