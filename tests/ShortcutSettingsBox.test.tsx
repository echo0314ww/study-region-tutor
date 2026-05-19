// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ShortcutSettingsBox } from '../src/renderer/src/components/ShortcutSettingsBox';
import { LocaleContext } from '../src/renderer/src/i18n';
import { DEFAULT_SETTINGS, DEFAULT_SHORTCUTS } from '../src/renderer/src/constants';
import type { ShortcutBinding, TutorSettings } from '../src/shared/types';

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

function render(initial: ShortcutBinding[] = DEFAULT_SHORTCUTS, conflictKeys: Set<string> = new Set()): {
  latestSettings: () => TutorSettings;
  onSettingsChange: (updater: (current: TutorSettings) => TutorSettings) => void;
} {
  let current: TutorSettings = { ...DEFAULT_SETTINGS, shortcuts: initial };
  const onSettingsChange = (updater: (s: TutorSettings) => TutorSettings): void => {
    current = updater(current);
    act(() => {
      root.render(
        <LocaleContext.Provider value="en">
          <ShortcutSettingsBox
            activeShortcuts={current.shortcuts}
            shortcutConflictKeys={conflictKeys}
            onSettingsChange={onSettingsChange}
          />
        </LocaleContext.Provider>
      );
    });
  };

  act(() => {
    root.render(
      <LocaleContext.Provider value="en">
        <ShortcutSettingsBox
          activeShortcuts={current.shortcuts}
          shortcutConflictKeys={conflictKeys}
          onSettingsChange={onSettingsChange}
        />
      </LocaleContext.Provider>
    );
  });

  return { latestSettings: () => current, onSettingsChange };
}

describe('ShortcutSettingsBox', () => {
  it('renders a row for every default shortcut', () => {
    render();
    expect(container.querySelectorAll('.shortcut-row')).toHaveLength(DEFAULT_SHORTCUTS.length);
  });

  it('toggling a checkbox flips that shortcut\'s enabled flag', () => {
    const { latestSettings } = render();
    const firstCheckbox = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(firstCheckbox.checked).toBe(true);

    act(() => {
      firstCheckbox.click();
    });

    expect(latestSettings().shortcuts[0].enabled).toBe(false);
  });

  it('typing a fresh shortcut via keydown captures the combo', () => {
    const { latestSettings } = render();
    const keyInput = container.querySelector('.shortcut-input-label input') as HTMLInputElement;

    act(() => {
      keyInput.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'X',
          ctrlKey: true,
          shiftKey: true,
          bubbles: true,
          cancelable: true
        })
      );
    });

    expect(latestSettings().shortcuts[0].key).toBe('Ctrl+Shift+X');
    expect(latestSettings().shortcuts[0].enabled).toBe(true);
  });

  it('highlights conflicting bindings with the conflict class and message', () => {
    const conflictKeys = new Set([DEFAULT_SHORTCUTS[0].key.trim()]);
    render(DEFAULT_SHORTCUTS, conflictKeys);

    const firstRow = container.querySelector('.shortcut-row');
    expect(firstRow?.className).toContain('conflict');
    expect(firstRow?.querySelector('.shortcut-conflict')).not.toBeNull();
  });

  it('Restore defaults button rewrites shortcuts to DEFAULT_SHORTCUTS', () => {
    const mutated: ShortcutBinding[] = DEFAULT_SHORTCUTS.map((s) => ({ ...s, enabled: false }));
    const { latestSettings } = render(mutated);

    expect(latestSettings().shortcuts.every((s) => s.enabled === false)).toBe(true);

    const restoreBtn = container.querySelector('.shortcut-settings-header button') as HTMLButtonElement;
    act(() => {
      restoreBtn.click();
    });

    expect(latestSettings().shortcuts).toEqual(DEFAULT_SHORTCUTS);
  });
});
