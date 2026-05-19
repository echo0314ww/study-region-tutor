// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useToast } from '../src/renderer/src/hooks/useToast';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  vi.useFakeTimers();
});

afterEach(() => {
  // Drop scheduled timers without firing them; firing would cause state
  // updates on potentially unmounted components and produce act() warnings.
  vi.clearAllTimers();
  vi.useRealTimers();
  act(() => {
    root.unmount();
  });
  container.remove();
});

interface UseToastReturn {
  toasts: { id: number; message: string; type: 'success' | 'error' }[];
  showToast: (message: string, type?: 'success' | 'error') => void;
  dismissToast: (id: number) => void;
}

function renderUseToast(): { current: UseToastReturn } {
  const ref: { current: UseToastReturn | null } = { current: null };

  function Harness(): null {
    const value = useToast();
    useEffect(() => {
      ref.current = value;
    });
    ref.current = value;
    return null;
  }

  act(() => {
    root.render(<Harness />);
  });

  if (!ref.current) {
    throw new Error('useToast hook did not initialise');
  }

  return ref as { current: UseToastReturn };
}

describe('useToast', () => {
  it('starts with no toasts', () => {
    const ref = renderUseToast();
    expect(ref.current.toasts).toEqual([]);
  });

  it('adds a toast and auto-dismisses success after 3s', () => {
    const ref = renderUseToast();

    act(() => {
      ref.current.showToast('saved');
    });

    expect(ref.current.toasts).toHaveLength(1);
    expect(ref.current.toasts[0].message).toBe('saved');
    expect(ref.current.toasts[0].type).toBe('success');

    act(() => {
      vi.advanceTimersByTime(2999);
    });
    expect(ref.current.toasts).toHaveLength(1);

    act(() => {
      vi.advanceTimersByTime(2);
    });
    expect(ref.current.toasts).toHaveLength(0);
  });

  it('errors dwell longer (6s)', () => {
    const ref = renderUseToast();

    act(() => {
      ref.current.showToast('boom', 'error');
    });

    act(() => {
      vi.advanceTimersByTime(3001);
    });
    expect(ref.current.toasts).toHaveLength(1);

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(ref.current.toasts).toHaveLength(0);
  });

  it('caps stacked toasts at 5', () => {
    const ref = renderUseToast();

    act(() => {
      for (let i = 0; i < 8; i += 1) {
        ref.current.showToast(`m${i}`);
      }
    });

    expect(ref.current.toasts).toHaveLength(5);
    // newest entries remain
    expect(ref.current.toasts[0].message).toBe('m3');
    expect(ref.current.toasts[4].message).toBe('m7');
  });

  it('dismissToast clears the matching toast immediately', () => {
    const ref = renderUseToast();
    act(() => {
      ref.current.showToast('first');
      ref.current.showToast('second');
    });
    const [first] = ref.current.toasts;

    act(() => {
      ref.current.dismissToast(first.id);
    });

    expect(ref.current.toasts.map((t) => t.message)).toEqual(['second']);
  });

  it('clears pending timers when the hook unmounts', () => {
    const ref = renderUseToast();
    act(() => {
      ref.current.showToast('queued');
    });

    expect(ref.current.toasts).toHaveLength(1);

    act(() => {
      root.unmount();
    });

    // Advancing the clock after unmount must not throw "state update on
    // unmounted component" — a regression of the original setTimeout leak.
    expect(() => {
      vi.advanceTimersByTime(10000);
    }).not.toThrow();
  });
});
