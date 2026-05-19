// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { HistoryBackupBar } from '../src/renderer/src/components/HistoryBackupBar';
import { LocaleContext } from '../src/renderer/src/i18n';
import type { StudyItem } from '../src/renderer/src/uiTypes';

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

function makeItem(id: string): StudyItem {
  return {
    id,
    title: id,
    subject: 'general',
    status: 'new',
    difficulty: 'normal',
    tags: [],
    favorite: false,
    mistakeReason: '',
    nextReviewAt: '',
    lastReviewedAt: '',
    reviewCount: 0,
    correctCount: 0,
    wrongCount: 0,
    appVersion: '1.4.0',
    model: '',
    providerId: '',
    updatedAt: '2026-05-18T10:00:00.000Z',
    createdAt: '2026-05-18T10:00:00.000Z',
    turns: []
  };
}

function render(opts: {
  studyItems?: StudyItem[];
  filteredItems?: StudyItem[];
  exportStatus?: string;
  backupStatus?: string;
} = {}) {
  const handlers = {
    onExport: vi.fn(),
    onMergeStrategyChange: vi.fn(),
    onExportBackup: vi.fn(),
    onImportBackup: vi.fn()
  };

  act(() => {
    root.render(
      <LocaleContext.Provider value="en">
        <HistoryBackupBar
          studyItems={opts.studyItems ?? []}
          filteredItems={opts.filteredItems ?? []}
          exportStatus={opts.exportStatus ?? ''}
          backupStatus={opts.backupStatus ?? ''}
          mergeStrategy="merge-prefer-imported"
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
    throw new Error(`button matching ${text} not found`);
  }
  return btn;
}

describe('HistoryBackupBar', () => {
  it('disables export buttons when no filtered items', () => {
    render({ filteredItems: [] });
    const md = findButton(/markdown/i);
    const anki = findButton(/anki/i);
    const obs = findButton(/obsidian/i);
    expect(md.disabled).toBe(true);
    expect(anki.disabled).toBe(true);
    expect(obs.disabled).toBe(true);
  });

  it('exports markdown / anki / obsidian when items present', () => {
    const items = [makeItem('a'), makeItem('b')];
    const handlers = render({ studyItems: items, filteredItems: items });

    act(() => findButton(/markdown/i).click());
    expect(handlers.onExport).toHaveBeenCalledWith('markdown', items);

    act(() => findButton(/anki/i).click());
    expect(handlers.onExport).toHaveBeenCalledWith('anki-csv', items);

    act(() => findButton(/obsidian/i).click());
    expect(handlers.onExport).toHaveBeenCalledWith('obsidian', items);
  });

  it('disables export backup when study library is empty', () => {
    render({ studyItems: [], filteredItems: [] });
    const backupBtn = findButton(/export backup/i);
    expect(backupBtn.disabled).toBe(true);
  });

  it('triggers onExportBackup / onImportBackup', () => {
    const items = [makeItem('a')];
    const handlers = render({ studyItems: items, filteredItems: items });

    act(() => findButton(/export backup/i).click());
    expect(handlers.onExportBackup).toHaveBeenCalledTimes(1);

    act(() => findButton(/import backup/i).click());
    expect(handlers.onImportBackup).toHaveBeenCalledTimes(1);
  });

  it('merge strategy select forwards change', () => {
    const handlers = render({ studyItems: [makeItem('a')], filteredItems: [makeItem('a')] });
    const select = container.querySelector('select') as HTMLSelectElement;

    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')?.set;
    act(() => {
      setter?.call(select, 'replace');
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(handlers.onMergeStrategyChange).toHaveBeenCalledWith('replace');
  });

  it('renders export and backup status text', () => {
    render({
      studyItems: [makeItem('a')],
      filteredItems: [makeItem('a')],
      exportStatus: 'exported to file.md',
      backupStatus: 'backup saved'
    });
    expect(container.textContent).toContain('exported to file.md');
    expect(container.textContent).toContain('backup saved');
  });
});
