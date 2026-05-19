// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { InputModeSection } from '../src/renderer/src/components/InputModeSection';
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
          <InputModeSection settings={current} onSettingsChange={onSettingsChange} />
        </LocaleContext.Provider>
      );
    });
  };

  act(() => {
    root.render(
      <LocaleContext.Provider value="en">
        <InputModeSection settings={current} onSettingsChange={onSettingsChange} />
      </LocaleContext.Provider>
    );
  });

  return { latest: () => current };
}

describe('InputModeSection', () => {
  it('disables OCR controls when in image mode', () => {
    render({ ...DEFAULT_SETTINGS, inputMode: 'image' });
    const selects = Array.from(container.querySelectorAll('select')) as HTMLSelectElement[];
    // 4 selects: inputMode, ocrLanguage, ocrPreprocess. (Math toggle is a checkbox.)
    // inputMode is index 0, never disabled. Others disabled.
    expect(selects[0].disabled).toBe(false);
    expect(selects[1].disabled).toBe(true);
    expect(selects[2].disabled).toBe(true);

    const mathToggle = container.querySelector('.toggle-row input[type="checkbox"]') as HTMLInputElement;
    expect(mathToggle.disabled).toBe(true);
  });

  it('enables OCR controls when in ocr-text mode', () => {
    render({ ...DEFAULT_SETTINGS, inputMode: 'ocr-text' });
    const selects = Array.from(container.querySelectorAll('select')) as HTMLSelectElement[];
    expect(selects.every((s) => !s.disabled)).toBe(true);
  });

  it('switching input mode toggles ocrMathMode availability', () => {
    const { latest } = render({ ...DEFAULT_SETTINGS, inputMode: 'image' });

    const inputModeSelect = container.querySelectorAll('select')[0] as HTMLSelectElement;
    act(() => {
      inputModeSelect.value = 'ocr-text';
      inputModeSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(latest().inputMode).toBe('ocr-text');
    const mathToggle = container.querySelector('.toggle-row input[type="checkbox"]') as HTMLInputElement;
    expect(mathToggle.disabled).toBe(false);
  });

  it('changing OCR preprocess mode updates settings', () => {
    const { latest } = render({ ...DEFAULT_SETTINGS, inputMode: 'ocr-text', ocrPreprocessMode: 'auto' });
    const selects = container.querySelectorAll('select');
    const preprocessSelect = selects[2] as HTMLSelectElement;

    act(() => {
      preprocessSelect.value = 'binary';
      preprocessSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(latest().ocrPreprocessMode).toBe('binary');
  });

  it('toggling math mode flips ocrMathMode', () => {
    const { latest } = render({ ...DEFAULT_SETTINGS, inputMode: 'ocr-text', ocrMathMode: false });
    const mathToggle = container.querySelector('.toggle-row input[type="checkbox"]') as HTMLInputElement;
    act(() => mathToggle.click());
    expect(latest().ocrMathMode).toBe(true);
  });
});
