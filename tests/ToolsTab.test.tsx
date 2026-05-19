// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ToolsTab } from '../src/renderer/src/components/ToolsTab';
import { LocaleContext } from '../src/renderer/src/i18n';
import { DEFAULT_SETTINGS } from '../src/renderer/src/constants';
import type { SettingsView } from '../src/renderer/src/uiTypes';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
    await flushPromises();
  });
  container.remove();
});

async function flushPromises(): Promise<void> {
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
}

async function render(settingsView: SettingsView) {
  const handlers = {
    onSettingsViewChange: vi.fn(),
    onSettingsChange: vi.fn(),
    onValidateProxyConnection: vi.fn(),
    onCopy: vi.fn()
  };

  await act(async () => {
    root.render(
      <LocaleContext.Provider value="en">
        <ToolsTab
          settings={DEFAULT_SETTINGS}
          apiDefaults={null}
          apiProviders={[]}
          modelOptions={[]}
          currentProxyUrl=""
          proxyHealthStatus="idle"
          proxyHealthMessage=""
          settingsView={settingsView}
          {...handlers}
        />
      </LocaleContext.Provider>
    );
    await flushPromises();
  });

  return handlers;
}

function findPill(text: RegExp): HTMLButtonElement {
  const btn = Array.from(container.querySelectorAll('.settings-guide-row button')).find((b) =>
    text.test(b.textContent || '')
  ) as HTMLButtonElement | undefined;
  if (!btn) {
    throw new Error(`pill matching ${text} not found; saw: ${Array.from(container.querySelectorAll('.settings-guide-row button')).map((b) => b.textContent).join('|')}`);
  }
  return btn;
}

describe('ToolsTab', () => {
  it('renders 4 pill buttons', async () => {
    await render('eval');
    const pills = container.querySelectorAll('.settings-guide-row button');
    expect(pills).toHaveLength(4);
  });

  it('marks the active pill (eval view)', async () => {
    await render('eval');
    const pills = Array.from(container.querySelectorAll('.settings-guide-row button')) as HTMLButtonElement[];
    expect(pills[0].className).toContain('active');
    expect(pills.slice(1).every((p) => !p.className.includes('active'))).toBe(true);
  });

  it('marks the active pill (promptTemplates view)', async () => {
    await render('promptTemplates');
    const pills = Array.from(container.querySelectorAll('.settings-guide-row button')) as HTMLButtonElement[];
    expect(pills[1].className).toContain('active');
  });

  it('marks the active pill (proxyAdmin view)', async () => {
    await render('proxyAdmin');
    const pills = Array.from(container.querySelectorAll('.settings-guide-row button')) as HTMLButtonElement[];
    expect(pills[3].className).toContain('active');
  });

  it('clicking a pill fires onSettingsViewChange with the matching view', async () => {
    const handlers = await render('eval');

    act(() => findPill(/template/i).click());
    expect(handlers.onSettingsViewChange).toHaveBeenLastCalledWith('promptTemplates');

    act(() => findPill(/generator/i).click());
    expect(handlers.onSettingsViewChange).toHaveBeenLastCalledWith('providerGenerator');

    act(() => findPill(/proxy admin|admin/i).click());
    expect(handlers.onSettingsViewChange).toHaveBeenLastCalledWith('proxyAdmin');

    act(() => findPill(/eval/i).click());
    expect(handlers.onSettingsViewChange).toHaveBeenLastCalledWith('eval');
  });
});
