// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ProxyAdvancedSection } from '../src/renderer/src/components/ProxyAdvancedSection';
import { LocaleContext } from '../src/renderer/src/i18n';
import { DEFAULT_SETTINGS } from '../src/renderer/src/constants';
import type { TutorSettings } from '../src/shared/types';
import type { ProxyHealthStatus } from '../src/renderer/src/uiTypes';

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

type Handlers = {
  onSettingsChange: ReturnType<typeof vi.fn>;
  onBackToNormal: ReturnType<typeof vi.fn>;
  onProxyHealthStatusChange: ReturnType<typeof vi.fn>;
  onProxyHealthMessageChange: ReturnType<typeof vi.fn>;
  onValidateProxyConnection: ReturnType<typeof vi.fn>;
};

function makeHandlers(): Handlers {
  return {
    onSettingsChange: vi.fn(),
    onBackToNormal: vi.fn(),
    onProxyHealthStatusChange: vi.fn(),
    onProxyHealthMessageChange: vi.fn(),
    onValidateProxyConnection: vi.fn()
  };
}

function render(
  opts: {
    settings?: Partial<TutorSettings>;
    proxyHealthStatus?: ProxyHealthStatus;
    proxyValidationText?: string;
  } = {},
  handlers: Handlers = makeHandlers()
): Handlers {
  act(() => {
    root.render(
      <LocaleContext.Provider value="en">
        <ProxyAdvancedSection
          settings={{ ...DEFAULT_SETTINGS, ...opts.settings }}
          proxyHealthStatus={opts.proxyHealthStatus ?? 'idle'}
          proxyValidationText={opts.proxyValidationText ?? ''}
          {...handlers}
        />
      </LocaleContext.Provider>
    );
  });
  return handlers;
}

function findButton(text: RegExp): HTMLButtonElement {
  const btn = Array.from(container.querySelectorAll('button')).find((b) =>
    text.test(b.textContent || '')
  ) as HTMLButtonElement | undefined;
  if (!btn) {
    throw new Error(`button matching ${text} not found; saw: ${Array.from(container.querySelectorAll('button')).map((b) => b.textContent).join('|')}`);
  }
  return btn;
}

describe('ProxyAdvancedSection', () => {
  it('back button fires onBackToNormal', () => {
    const handlers = render();
    const backBtn = findButton(/back|normal/i);
    act(() => backBtn.click());
    expect(handlers.onBackToNormal).toHaveBeenCalledTimes(1);
  });

  it('editing the URL clears health status/message and updates settings', () => {
    const handlers = render({ settings: { proxyUrl: 'https://old.example' } });
    const input = container.querySelector('input') as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
    act(() => {
      setter?.call(input, 'https://new.example');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(handlers.onSettingsChange).toHaveBeenCalled();
    expect(handlers.onProxyHealthStatusChange).toHaveBeenCalledWith('idle');
    expect(handlers.onProxyHealthMessageChange).toHaveBeenCalledWith('');
  });

  it('validate button fires onValidateProxyConnection', () => {
    const handlers = render();
    const validateBtn = findButton(/test connection/i);
    act(() => validateBtn.click());
    expect(handlers.onValidateProxyConnection).toHaveBeenCalledTimes(1);
  });

  it('validate button is disabled while checking', () => {
    render({ proxyHealthStatus: 'checking' });
    const validateBtn = findButton(/testing/i);
    expect(validateBtn.disabled).toBe(true);
  });

  it('restore default button is disabled when proxyUrl is empty', () => {
    render({ settings: { proxyUrl: '' } });
    const restoreBtn = findButton(/restore|default/i);
    expect(restoreBtn.disabled).toBe(true);
  });

  it('restore default button clears proxyUrl and sets restored message', () => {
    const handlers = render({ settings: { proxyUrl: 'https://custom.example' } });
    const restoreBtn = findButton(/restore|default/i);
    expect(restoreBtn.disabled).toBe(false);
    act(() => restoreBtn.click());
    expect(handlers.onSettingsChange).toHaveBeenCalled();
    expect(handlers.onProxyHealthStatusChange).toHaveBeenCalledWith('idle');
    expect(handlers.onProxyHealthMessageChange).toHaveBeenCalled();
  });

  it('renders validation result and marks danger when error', () => {
    render({ proxyHealthStatus: 'error', proxyValidationText: 'unreachable' });
    const result = container.querySelector('.proxy-validation-result');
    expect(result?.textContent).toContain('unreachable');
    expect(result?.className).toContain('danger');
  });

  it('hides validation result when text is empty', () => {
    render({ proxyHealthStatus: 'idle', proxyValidationText: '' });
    expect(container.querySelector('.proxy-validation-result')).toBeNull();
  });
});
