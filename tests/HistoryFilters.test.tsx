// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { HistoryFilters } from '../src/renderer/src/components/HistoryFilters';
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

type Handlers = {
  onQueryChange: ReturnType<typeof vi.fn>;
  onSubjectChange: ReturnType<typeof vi.fn>;
  onStatusChange: ReturnType<typeof vi.fn>;
  onDifficultyChange: ReturnType<typeof vi.fn>;
  onUpdatedFromChange: ReturnType<typeof vi.fn>;
  onUpdatedToChange: ReturnType<typeof vi.fn>;
  onFavoritesOnlyChange: ReturnType<typeof vi.fn>;
  onDueOnlyChange: ReturnType<typeof vi.fn>;
  onMistakesOnlyChange: ReturnType<typeof vi.fn>;
  onClearFilters: ReturnType<typeof vi.fn>;
};

function makeHandlers(): Handlers {
  return {
    onQueryChange: vi.fn(),
    onSubjectChange: vi.fn(),
    onStatusChange: vi.fn(),
    onDifficultyChange: vi.fn(),
    onUpdatedFromChange: vi.fn(),
    onUpdatedToChange: vi.fn(),
    onFavoritesOnlyChange: vi.fn(),
    onDueOnlyChange: vi.fn(),
    onMistakesOnlyChange: vi.fn(),
    onClearFilters: vi.fn()
  };
}

function render(hasActiveFilters: boolean, handlers: Handlers): void {
  act(() => {
    root.render(
      <LocaleContext.Provider value="en">
        <HistoryFilters
          query=""
          subject="all"
          status="all"
          difficulty="all"
          updatedFrom=""
          updatedTo=""
          favoritesOnly={false}
          dueOnly={false}
          mistakesOnly={false}
          hasActiveFilters={hasActiveFilters}
          {...handlers}
        />
      </LocaleContext.Provider>
    );
  });
}

function fireChange(input: HTMLInputElement | HTMLSelectElement, value: string): void {
  const proto = input instanceof HTMLSelectElement ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('HistoryFilters', () => {
  it('search input fires onQueryChange', () => {
    const handlers = makeHandlers();
    render(false, handlers);
    const search = container.querySelector('.history-search input') as HTMLInputElement;
    act(() => {
      fireChange(search, 'derivatives');
    });
    expect(handlers.onQueryChange).toHaveBeenLastCalledWith('derivatives');
  });

  it('subject/status/difficulty selects all wire up', () => {
    const handlers = makeHandlers();
    render(false, handlers);
    const selects = container.querySelectorAll('select');
    expect(selects).toHaveLength(3);

    act(() => fireChange(selects[0] as HTMLSelectElement, 'math'));
    expect(handlers.onSubjectChange).toHaveBeenCalledWith('math');

    act(() => fireChange(selects[1] as HTMLSelectElement, 'reviewing'));
    expect(handlers.onStatusChange).toHaveBeenCalledWith('reviewing');

    act(() => fireChange(selects[2] as HTMLSelectElement, 'hard'));
    expect(handlers.onDifficultyChange).toHaveBeenCalledWith('hard');
  });

  it('date inputs forward values', () => {
    const handlers = makeHandlers();
    render(false, handlers);
    const dates = container.querySelectorAll('.history-date-filter input[type="date"]');
    expect(dates).toHaveLength(2);

    act(() => fireChange(dates[0] as HTMLInputElement, '2026-01-01'));
    expect(handlers.onUpdatedFromChange).toHaveBeenCalledWith('2026-01-01');

    act(() => fireChange(dates[1] as HTMLInputElement, '2026-05-18'));
    expect(handlers.onUpdatedToChange).toHaveBeenCalledWith('2026-05-18');
  });

  it('three checkbox filters each fire their handler', () => {
    const handlers = makeHandlers();
    render(false, handlers);
    const boxes = container.querySelectorAll('.history-favorite-filter input[type="checkbox"]') as NodeListOf<HTMLInputElement>;
    expect(boxes).toHaveLength(3);

    act(() => boxes[0].click());
    expect(handlers.onFavoritesOnlyChange).toHaveBeenCalledWith(true);

    act(() => boxes[1].click());
    expect(handlers.onDueOnlyChange).toHaveBeenCalledWith(true);

    act(() => boxes[2].click());
    expect(handlers.onMistakesOnlyChange).toHaveBeenCalledWith(true);
  });

  it('Clear filters button is disabled when no filters active', () => {
    const handlers = makeHandlers();
    render(false, handlers);
    const clearBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      /clear/i.test(b.textContent || '')
    ) as HTMLButtonElement;
    expect(clearBtn.disabled).toBe(true);
  });

  it('Clear filters button fires handler when active', () => {
    const handlers = makeHandlers();
    render(true, handlers);
    const clearBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      /clear/i.test(b.textContent || '')
    ) as HTMLButtonElement;
    expect(clearBtn.disabled).toBe(false);
    act(() => clearBtn.click());
    expect(handlers.onClearFilters).toHaveBeenCalledTimes(1);
  });
});
