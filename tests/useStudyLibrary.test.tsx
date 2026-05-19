// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  useStudyLibrary,
  type UseStudyLibraryReturn
} from '../src/renderer/src/hooks/useStudyLibrary';
import { DEFAULT_SETTINGS, STUDY_LIBRARY_STORAGE_KEY } from '../src/renderer/src/constants';
import type { StudyItem, UiConversationTurn } from '../src/renderer/src/uiTypes';

let container: HTMLDivElement;
let root: Root;
const storage = new Map<string, string>();
let exportStudyLibraryMock: ReturnType<typeof vi.fn>;
let extractStudyMetadataMock: ReturnType<typeof vi.fn>;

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

  exportStudyLibraryMock = vi.fn();
  extractStudyMetadataMock = vi.fn().mockReturnValue(new Promise(() => {}));
  Object.assign(window, {
    studyTutor: {
      exportStudyLibrary: exportStudyLibraryMock,
      extractStudyMetadata: extractStudyMetadataMock
    }
  });
});

afterEach(() => {
  vi.useRealTimers();
  act(() => {
    root.unmount();
  });
  container.remove();
});

type Deps = Parameters<typeof useStudyLibrary>[0];

function defaultDeps(over: Partial<Deps> = {}): Deps {
  return {
    activeStudyItemId: '',
    conversationTurns: [],
    isLoading: false,
    ocrPreviewActive: false,
    settings: DEFAULT_SETTINGS,
    appVersion: '1.4.0',
    canExportConversation: false,
    onRestoreItem: vi.fn(),
    onDeleteConfirm: vi.fn(),
    onClearConfirm: vi.fn(),
    ...over
  };
}

function renderHook(deps: Deps): {
  current: UseStudyLibraryReturn;
  rerender: (next: Deps) => void;
} {
  const ref: { current: UseStudyLibraryReturn | null } = { current: null };

  function Harness(props: { deps: Deps }): null {
    ref.current = useStudyLibrary(props.deps);
    return null;
  }

  let currentDeps = deps;
  act(() => {
    root.render(<Harness deps={currentDeps} />);
  });

  return {
    get current() {
      if (!ref.current) {
        throw new Error('useStudyLibrary did not initialise');
      }
      return ref.current;
    },
    rerender(next: Deps) {
      currentDeps = next;
      act(() => {
        root.render(<Harness deps={currentDeps} />);
      });
    }
  };
}

function makeTurns(): UiConversationTurn[] {
  return [
    { id: 'u1', role: 'user', content: 'derivative of x squared' },
    { id: 'a1', role: 'assistant', content: 'd/dx(x^2) = 2x' }
  ];
}

describe('useStudyLibrary', () => {
  it('starts empty when localStorage has no library and no legacy history', () => {
    const ref = renderHook(defaultDeps());
    expect(ref.current.studyItems).toEqual([]);
    expect(ref.current.studyLibraryExportStatus).toBe('');
    expect(ref.current.isCurrentStudyItemFavorite).toBe(false);
  });

  it('loads pre-existing items from localStorage on mount', () => {
    const item = {
      id: 'study-existing',
      title: 'cached item',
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
      turns: [
        { id: 'u', role: 'user', content: 'q' },
        { id: 'a', role: 'assistant', content: 'a' }
      ]
    };
    storage.set(STUDY_LIBRARY_STORAGE_KEY, JSON.stringify([item]));

    const ref = renderHook(defaultDeps());
    expect(ref.current.studyItems).toHaveLength(1);
    expect(ref.current.studyItems[0].id).toBe('study-existing');
  });

  it('upserts a study item when active session and conversation present', () => {
    const ref = renderHook(
      defaultDeps({
        activeStudyItemId: 'study-new',
        conversationTurns: makeTurns()
      })
    );

    expect(ref.current.studyItems).toHaveLength(1);
    expect(ref.current.studyItems[0].id).toBe('study-new');
  });

  it('does not upsert while OCR preview is active', () => {
    const ref = renderHook(
      defaultDeps({
        activeStudyItemId: 'study-x',
        conversationTurns: makeTurns(),
        ocrPreviewActive: true
      })
    );
    expect(ref.current.studyItems).toEqual([]);
  });

  it('updateStudyItem mutates the matching record', () => {
    const ref = renderHook(
      defaultDeps({
        activeStudyItemId: 'study-1',
        conversationTurns: makeTurns()
      })
    );
    expect(ref.current.studyItems[0].title).toBeTruthy();

    act(() => {
      ref.current.updateStudyItem('study-1', { title: 'Renamed' });
    });
    expect(ref.current.studyItems[0].title).toBe('Renamed');
  });

  it('reviewStudyItem increments review counters', () => {
    const ref = renderHook(
      defaultDeps({
        activeStudyItemId: 'study-1',
        conversationTurns: makeTurns()
      })
    );

    act(() => {
      ref.current.reviewStudyItem('study-1', 'good');
    });

    const reviewed = ref.current.studyItems[0];
    expect(reviewed.reviewCount).toBe(1);
    expect(reviewed.correctCount).toBe(1);
  });

  it('toggleCurrentStudyItemFavorite flips favorite when canExport is true', () => {
    const ref = renderHook(
      defaultDeps({
        activeStudyItemId: 'study-1',
        conversationTurns: makeTurns(),
        canExportConversation: true
      })
    );

    act(() => {
      ref.current.toggleCurrentStudyItemFavorite();
    });
    expect(ref.current.studyItems[0].favorite).toBe(true);

    act(() => {
      ref.current.toggleCurrentStudyItemFavorite();
    });
    expect(ref.current.studyItems[0].favorite).toBe(false);
  });

  it('toggleCurrentStudyItemFavorite is a no-op when canExport is false', () => {
    const ref = renderHook(
      defaultDeps({
        activeStudyItemId: 'study-1',
        conversationTurns: makeTurns(),
        canExportConversation: false
      })
    );
    const before = ref.current.studyItems[0]?.favorite;
    act(() => {
      ref.current.toggleCurrentStudyItemFavorite();
    });
    expect(ref.current.studyItems[0]?.favorite ?? false).toBe(before ?? false);
  });

  it('restoreStudyItem updates lastReviewedAt and notifies onRestoreItem', () => {
    const onRestoreItem = vi.fn();
    const ref = renderHook(
      defaultDeps({
        activeStudyItemId: 'study-1',
        conversationTurns: makeTurns(),
        onRestoreItem
      })
    );

    const item = ref.current.studyItems[0];
    act(() => {
      ref.current.restoreStudyItem(item);
    });
    expect(onRestoreItem).toHaveBeenCalledWith(item);
    expect(ref.current.studyItems[0].lastReviewedAt).toBeTruthy();
  });

  it('deleteStudyItem delegates to onDeleteConfirm', () => {
    const onDeleteConfirm = vi.fn();
    const ref = renderHook(defaultDeps({ onDeleteConfirm }));
    act(() => ref.current.deleteStudyItem('study-1'));
    expect(onDeleteConfirm).toHaveBeenCalledWith('study-1');
  });

  it('clearStudyItems delegates to onClearConfirm', () => {
    const onClearConfirm = vi.fn();
    const ref = renderHook(defaultDeps({ onClearConfirm }));
    act(() => ref.current.clearStudyItems());
    expect(onClearConfirm).toHaveBeenCalledTimes(1);
  });

  it('replaceStudyItems swaps the entire list', () => {
    const ref = renderHook(defaultDeps());
    const incoming: StudyItem[] = [
      {
        ...({} as StudyItem),
        id: 'imported-1',
        title: 'imported',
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
      }
    ];
    act(() => ref.current.replaceStudyItems(incoming));
    expect(ref.current.studyItems).toEqual(incoming);
  });

  it('exportStudyItems returns immediately when items is empty', async () => {
    const ref = renderHook(defaultDeps());
    await act(async () => {
      await ref.current.exportStudyItems('markdown', []);
    });
    expect(exportStudyLibraryMock).not.toHaveBeenCalled();
  });

  it('exportStudyItems writes a success status when IPC returns a filePath', async () => {
    exportStudyLibraryMock.mockResolvedValue({ canceled: false, filePath: '/tmp/lib.md' });
    const ref = renderHook(
      defaultDeps({
        activeStudyItemId: 'study-1',
        conversationTurns: makeTurns()
      })
    );
    const items = ref.current.studyItems;
    await act(async () => {
      await ref.current.exportStudyItems('markdown', items);
    });
    expect(exportStudyLibraryMock).toHaveBeenCalledTimes(1);
    expect(ref.current.studyLibraryExportStatus).toContain('/tmp/lib.md');
  });

  it('exportStudyItems writes the error message when IPC rejects', async () => {
    exportStudyLibraryMock.mockRejectedValue(new Error('disk full'));
    const ref = renderHook(
      defaultDeps({
        activeStudyItemId: 'study-1',
        conversationTurns: makeTurns()
      })
    );
    const items = ref.current.studyItems;
    await act(async () => {
      await ref.current.exportStudyItems('markdown', items);
    });
    expect(ref.current.studyLibraryExportStatus).toBe('disk full');
  });

  it('debounced persist writes to localStorage after items mutate', async () => {
    const ref = renderHook(
      defaultDeps({
        activeStudyItemId: 'study-1',
        conversationTurns: makeTurns()
      })
    );

    // Wait past the 200ms debounce for the initial save.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 250));
    });
    storage.delete(STUDY_LIBRARY_STORAGE_KEY);

    act(() => {
      ref.current.updateStudyItem('study-1', { title: 'persisted-title' });
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 250));
    });

    const stored = storage.get(STUDY_LIBRARY_STORAGE_KEY);
    expect(stored).toBeTruthy();
    expect(stored!).toContain('persisted-title');
  });
});
