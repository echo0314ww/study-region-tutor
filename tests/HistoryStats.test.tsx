// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { HistoryStats } from '../src/renderer/src/components/HistoryStats';
import { LocaleContext } from '../src/renderer/src/i18n';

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

function render(stats: { total: number; due: number; newCount: number; reviewing: number; mastered: number; mistakes: number }, locale: 'zh-CN' | 'en' = 'en'): void {
  act(() => {
    root.render(
      <LocaleContext.Provider value={locale}>
        <HistoryStats stats={stats} />
      </LocaleContext.Provider>
    );
  });
}

describe('HistoryStats', () => {
  it('renders all six counter badges', () => {
    render({ total: 12, due: 3, newCount: 4, reviewing: 5, mastered: 2, mistakes: 1 });
    const spans = container.querySelectorAll('.history-stats span');
    expect(spans).toHaveLength(6);
  });

  it('substitutes the count placeholder into each badge', () => {
    render({ total: 12, due: 3, newCount: 4, reviewing: 5, mastered: 2, mistakes: 1 }, 'en');
    const text = container.textContent ?? '';
    expect(text).toContain('12');
    expect(text).toContain('3');
    expect(text).toContain('4');
    expect(text).toContain('5');
    expect(text).toContain('2');
    expect(text).toContain('1');
  });

  it('uses the locale\'s strings', () => {
    render({ total: 0, due: 0, newCount: 0, reviewing: 0, mastered: 0, mistakes: 0 }, 'en');
    expect(container.textContent).toMatch(/total|due|mastered/i);
  });
});
