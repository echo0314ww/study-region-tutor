// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMount } from '../src/renderer/src/components/LazyMount';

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

describe('LazyMount', () => {
  it('renders children eagerly when eager=true', () => {
    act(() => {
      root.render(
        <LazyMount eager>
          <div data-testid="content">payload</div>
        </LazyMount>
      );
    });
    expect(container.querySelector('[data-testid="content"]')?.textContent).toBe('payload');
    expect(container.querySelector('.lazy-mount-placeholder')).toBeNull();
  });

  it('renders a placeholder with reserved height when not eager and IO is available', () => {
    // Provide a no-op IntersectionObserver so the hook keeps the placeholder.
    class FakeIO {
      observe(): void {
        /* no-op: keeps placeholder visible until user manually triggers */
      }
      disconnect(): void {
        /* no-op */
      }
      unobserve(): void {
        /* no-op */
      }
    }
    (window as unknown as { IntersectionObserver: typeof FakeIO }).IntersectionObserver = FakeIO;

    act(() => {
      root.render(
        <LazyMount placeholderHeight={300}>
          <div data-testid="content">payload</div>
        </LazyMount>
      );
    });

    const placeholder = container.querySelector('.lazy-mount-placeholder') as HTMLDivElement | null;
    expect(placeholder).not.toBeNull();
    expect(placeholder?.style.minHeight).toBe('300px');
    expect(container.querySelector('[data-testid="content"]')).toBeNull();
  });

  it('mounts immediately when IntersectionObserver is not available (older webview / SSR)', () => {
    // Strip IntersectionObserver: the component must mount the children anyway
    // so we never get stuck showing a placeholder forever.
    const originalIO = (window as unknown as { IntersectionObserver?: unknown }).IntersectionObserver;
    delete (window as unknown as { IntersectionObserver?: unknown }).IntersectionObserver;

    try {
      act(() => {
        root.render(
          <LazyMount>
            <div data-testid="content">payload</div>
          </LazyMount>
        );
      });
      expect(container.querySelector('[data-testid="content"]')?.textContent).toBe('payload');
    } finally {
      (window as unknown as { IntersectionObserver?: unknown }).IntersectionObserver = originalIO;
    }
  });

  it('mounts children when the IntersectionObserver callback fires with intersecting=true', () => {
    type IOEntry = { isIntersecting: boolean };
    type IOCallback = (entries: IOEntry[]) => void;
    let captured: IOCallback | null = null;

    class FakeIO {
      constructor(cb: IOCallback) {
        captured = cb;
      }
      observe(): void {
        /* no-op */
      }
      disconnect(): void {
        /* no-op */
      }
      unobserve(): void {
        /* no-op */
      }
    }
    (window as unknown as { IntersectionObserver: typeof FakeIO }).IntersectionObserver = FakeIO;

    act(() => {
      root.render(
        <LazyMount>
          <div data-testid="content">payload</div>
        </LazyMount>
      );
    });
    expect(container.querySelector('[data-testid="content"]')).toBeNull();
    expect(captured).not.toBeNull();

    act(() => {
      captured?.([{ isIntersecting: true }]);
    });

    expect(container.querySelector('[data-testid="content"]')?.textContent).toBe('payload');
    expect(container.querySelector('.lazy-mount-placeholder')).toBeNull();
  });
});
