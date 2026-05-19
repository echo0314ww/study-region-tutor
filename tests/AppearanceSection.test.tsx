// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { AppearanceSection } from '../src/renderer/src/components/AppearanceSection';
import { LocaleContext } from '../src/renderer/src/i18n';
import { DEFAULT_SETTINGS } from '../src/renderer/src/constants';
import type { TutorSettings } from '../src/shared/types';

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

function render(initial: TutorSettings): { latest: () => TutorSettings } {
  let current = initial;
  const onSettingsChange = (updater: (s: TutorSettings) => TutorSettings): void => {
    current = updater(current);
    act(() => {
      root.render(
        <LocaleContext.Provider value="en">
          <AppearanceSection settings={current} onSettingsChange={onSettingsChange} />
        </LocaleContext.Provider>
      );
    });
  };

  act(() => {
    root.render(
      <LocaleContext.Provider value="en">
        <AppearanceSection settings={current} onSettingsChange={onSettingsChange} />
      </LocaleContext.Provider>
    );
  });

  return { latest: () => current };
}

describe('AppearanceSection', () => {
  it('renders language/theme/font selects + reasoningOnly toggle', () => {
    render(DEFAULT_SETTINGS);
    expect(container.querySelectorAll('select')).toHaveLength(3);
    expect(container.querySelector('.toggle-row input[type="checkbox"]')).not.toBeNull();
  });

  it('changing language updates settings', () => {
    const { latest } = render(DEFAULT_SETTINGS);
    const languageSelect = container.querySelectorAll('select')[0] as HTMLSelectElement;
    act(() => {
      languageSelect.value = 'en';
      languageSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(latest().language).toBe('en');
  });

  it('changing theme to dark updates settings', () => {
    const { latest } = render(DEFAULT_SETTINGS);
    const themeSelect = container.querySelectorAll('select')[1] as HTMLSelectElement;
    act(() => {
      themeSelect.value = 'dark';
      themeSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(latest().theme).toBe('dark');
  });

  it('changing font scale to extra-large updates settings', () => {
    const { latest } = render(DEFAULT_SETTINGS);
    const fontSelect = container.querySelectorAll('select')[2] as HTMLSelectElement;
    act(() => {
      fontSelect.value = 'extra-large';
      fontSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(latest().fontScale).toBe('extra-large');
  });

  it('reasoningOnly toggle flips the boolean', () => {
    const { latest } = render({ ...DEFAULT_SETTINGS, reasoningOnly: false });
    const toggle = container.querySelector('.toggle-row input[type="checkbox"]') as HTMLInputElement;
    act(() => toggle.click());
    expect(latest().reasoningOnly).toBe(true);
  });

  it('falls back to system theme and normal font when undefined', () => {
    const settings = { ...DEFAULT_SETTINGS } as TutorSettings;
    delete (settings as { theme?: unknown }).theme;
    delete (settings as { fontScale?: unknown }).fontScale;
    render(settings);
    const themeSelect = container.querySelectorAll('select')[1] as HTMLSelectElement;
    const fontSelect = container.querySelectorAll('select')[2] as HTMLSelectElement;
    expect(themeSelect.value).toBe('system');
    expect(fontSelect.value).toBe('normal');
  });
});
