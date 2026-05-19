// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { HistoryItemCard } from '../src/renderer/src/components/HistoryItemCard';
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

function makeItem(overrides: Partial<StudyItem> = {}): StudyItem {
  return {
    id: 'study-1',
    title: 'Sample question',
    subject: 'general',
    status: 'new',
    difficulty: 'normal',
    tags: ['algebra'],
    favorite: false,
    mistakeReason: '',
    nextReviewAt: '2026-06-01T00:00:00.000Z',
    lastReviewedAt: '',
    reviewCount: 0,
    correctCount: 0,
    wrongCount: 0,
    appVersion: '1.4.0',
    model: 'gpt-5',
    providerId: 'openai',
    updatedAt: '2026-05-18T10:00:00.000Z',
    createdAt: '2026-05-10T08:00:00.000Z',
    turns: [
      { id: 't1', role: 'user', content: 'q' },
      { id: 't2', role: 'assistant', content: 'a' }
    ],
    ...overrides
  };
}

type Handlers = {
  onRestore: ReturnType<typeof vi.fn>;
  onUpdate: ReturnType<typeof vi.fn>;
  onDelete: ReturnType<typeof vi.fn>;
  onReview: ReturnType<typeof vi.fn>;
  onUpdateDraft: ReturnType<typeof vi.fn>;
  onCommitDraft: ReturnType<typeof vi.fn>;
};

function makeHandlers(): Handlers {
  return {
    onRestore: vi.fn(),
    onUpdate: vi.fn(),
    onDelete: vi.fn(),
    onReview: vi.fn(),
    onUpdateDraft: vi.fn(),
    onCommitDraft: vi.fn()
  };
}

function render(item: StudyItem, handlers: Handlers): void {
  act(() => {
    root.render(
      <LocaleContext.Provider value="en">
        <HistoryItemCard
          item={item}
          index={0}
          draft={undefined}
          formatTime={(v) => v}
          formatDate={(v) => v}
          {...handlers}
        />
      </LocaleContext.Provider>
    );
  });
}

describe('HistoryItemCard', () => {
  it('renders title and meta', () => {
    render(makeItem(), makeHandlers());
    expect(container.querySelector('.history-item-open strong')?.textContent).toBe('Sample question');
    expect(container.textContent).toContain('gpt-5');
  });

  it('open header click calls onRestore', () => {
    const handlers = makeHandlers();
    const item = makeItem();
    render(item, handlers);
    const openBtn = container.querySelector('.history-item-open') as HTMLButtonElement;
    act(() => openBtn.click());
    expect(handlers.onRestore).toHaveBeenCalledWith(item);
  });

  it('favorite toggle flips favorite', () => {
    const handlers = makeHandlers();
    render(makeItem({ favorite: false }), handlers);
    const buttons = Array.from(container.querySelectorAll('.history-item-controls button')) as HTMLButtonElement[];
    act(() => buttons[0].click());
    expect(handlers.onUpdate).toHaveBeenCalledWith('study-1', { favorite: true });
  });

  it('delete button fires onDelete', () => {
    const handlers = makeHandlers();
    render(makeItem(), handlers);
    const buttons = Array.from(container.querySelectorAll('.history-item-controls button')) as HTMLButtonElement[];
    act(() => buttons[1].click());
    expect(handlers.onDelete).toHaveBeenCalledWith('study-1');
  });

  it('renders the four review-grade buttons and wires them up', () => {
    const handlers = makeHandlers();
    render(makeItem(), handlers);
    const buttons = container.querySelectorAll('.history-review-row .secondary-button');
    expect(buttons).toHaveLength(4);
    act(() => (buttons[0] as HTMLButtonElement).click());
    expect(handlers.onReview).toHaveBeenCalledWith('study-1', 'again');

    act(() => (buttons[3] as HTMLButtonElement).click());
    expect(handlers.onReview).toHaveBeenCalledWith('study-1', 'easy');
  });

  it('title input change triggers onUpdateDraft', () => {
    const handlers = makeHandlers();
    render(makeItem(), handlers);
    const titleInput = container.querySelectorAll('.history-item-fields input')[0] as HTMLInputElement;

    const proto = window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    act(() => {
      setter?.call(titleInput, 'New title');
      titleInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    expect(handlers.onUpdateDraft).toHaveBeenLastCalledWith('study-1', { title: 'New title' });
  });

  it('blur on field triggers onCommitDraft', () => {
    const handlers = makeHandlers();
    render(makeItem(), handlers);
    const titleInput = container.querySelectorAll('.history-item-fields input')[0] as HTMLInputElement;

    // React's onBlur listens for `focusout` (which bubbles), not the
    // non-bubbling `blur` event.
    act(() => {
      titleInput.dispatchEvent(new Event('focusout', { bubbles: true }));
    });

    expect(handlers.onCommitDraft).toHaveBeenCalledWith('study-1');
  });

  it('subject select forwards onUpdate', () => {
    const handlers = makeHandlers();
    render(makeItem(), handlers);
    const selects = container.querySelectorAll('.history-item-fields select');
    const subjectSelect = selects[0] as HTMLSelectElement;

    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')?.set;
    act(() => {
      setter?.call(subjectSelect, 'math');
      subjectSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(handlers.onUpdate).toHaveBeenLastCalledWith('study-1', { subject: 'math' });
  });

  it('metadata row renders when item.metadata is present', () => {
    const handlers = makeHandlers();
    render(
      makeItem({
        metadata: {
          subject: 'math',
          topic: 'Derivatives',
          questionType: 'Calculation',
          difficulty: 'normal',
          tags: [],
          keyPoints: ['chain rule', 'power rule'],
          mistakeTraps: [],
          summary: ''
        }
      }),
      handlers
    );
    const meta = container.querySelector('.history-metadata');
    expect(meta).not.toBeNull();
    expect(meta?.textContent).toContain('Derivatives');
    expect(meta?.textContent).toContain('chain rule');
  });

  it('omits the metadata row when item.metadata is undefined', () => {
    render(makeItem({ metadata: undefined }), makeHandlers());
    expect(container.querySelector('.history-metadata')).toBeNull();
  });

  it('uses the draft value when supplied (overrides item value in inputs)', () => {
    const handlers = makeHandlers();
    act(() => {
      root.render(
        <LocaleContext.Provider value="en">
          <HistoryItemCard
            item={makeItem()}
            index={0}
            draft={{ title: 'Draft title' }}
            formatTime={(v) => v}
            formatDate={(v) => v}
            {...handlers}
          />
        </LocaleContext.Provider>
      );
    });
    const titleInput = container.querySelectorAll('.history-item-fields input')[0] as HTMLInputElement;
    expect(titleInput.value).toBe('Draft title');
  });
});
