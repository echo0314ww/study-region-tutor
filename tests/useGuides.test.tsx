// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useGuides, shouldAutoShowGuide, type UseGuidesReturn } from '../src/renderer/src/hooks/useGuides';
import {
  PRODUCT_GUIDE_SEEN_VERSION_KEY,
  RELEASE_GUIDE_SEEN_VERSION_KEY
} from '../src/renderer/src/constants';

let container: HTMLDivElement;
let root: Root;
const storage = new Map<string, string>();

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);

  storage.clear();
  // Override localStorage with a Map-backed stub so we can inspect writes.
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
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
});

function renderHook(appVersion: string): { current: UseGuidesReturn } {
  const ref: { current: UseGuidesReturn | null } = { current: null };
  function Harness(): null {
    ref.current = useGuides(appVersion);
    return null;
  }
  act(() => {
    root.render(<Harness />);
  });
  if (!ref.current) {
    throw new Error('useGuides did not initialise');
  }
  return ref as { current: UseGuidesReturn };
}

describe('useGuides', () => {
  it('initial state has no active guide', () => {
    const { current } = renderHook('1.4.0');
    expect(current.activeGuideKind).toBeNull();
    expect(current.activeGuide).toBeNull();
  });

  it('openGuide switches activeGuideKind and computes definition', () => {
    const ref = renderHook('1.4.0');
    act(() => ref.current.openGuide('product'));
    expect(ref.current.activeGuideKind).toBe('product');
    expect(ref.current.activeGuide).not.toBeNull();
    expect(ref.current.activeGuide?.kind).toBe('product');
  });

  it('markGuideSeen for product stores the appVersion and closes the panel', () => {
    const ref = renderHook('1.4.0');
    act(() => ref.current.openGuide('product'));

    act(() => ref.current.markGuideSeen('product'));
    expect(storage.get(PRODUCT_GUIDE_SEEN_VERSION_KEY)).toBe('1.4.0');
    expect(ref.current.activeGuideKind).toBeNull();
  });

  it('markGuideSeen for release stores the appVersion and closes the panel', () => {
    const ref = renderHook('1.4.0');
    act(() => ref.current.openGuide('release'));

    act(() => ref.current.markGuideSeen('release'));
    expect(storage.get(RELEASE_GUIDE_SEEN_VERSION_KEY)).toBe('1.4.0');
    expect(ref.current.activeGuideKind).toBeNull();
  });

  it('markGuideSeen for history does not write to localStorage', () => {
    const ref = renderHook('1.4.0');
    act(() => ref.current.openGuide('history'));
    act(() => ref.current.markGuideSeen('history'));
    expect(storage.has(PRODUCT_GUIDE_SEEN_VERSION_KEY)).toBe(false);
    expect(storage.has(RELEASE_GUIDE_SEEN_VERSION_KEY)).toBe(false);
    expect(ref.current.activeGuideKind).toBeNull();
  });
});

describe('shouldAutoShowGuide', () => {
  it('returns null when appVersion is empty', () => {
    expect(shouldAutoShowGuide('', null)).toBeNull();
  });

  it('returns null when a guide is already showing', () => {
    expect(shouldAutoShowGuide('1.4.0', 'product')).toBeNull();
  });

  it('returns null until both seen-version keys are initialised', () => {
    // No keys yet → unknown state, prefer not to interrupt
    expect(shouldAutoShowGuide('1.4.0', null)).toBeNull();
  });

  it("returns 'product' when product guide hasn't been seen for current version", () => {
    storage.set(PRODUCT_GUIDE_SEEN_VERSION_KEY, '1.3.0');
    storage.set(RELEASE_GUIDE_SEEN_VERSION_KEY, '1.4.0');
    expect(shouldAutoShowGuide('1.4.0', null)).toBe('product');
  });
});
