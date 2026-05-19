// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ErrorBoundary } from '../src/renderer/src/components/ErrorBoundary';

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

function Bomb({ shouldExplode }: { shouldExplode: boolean }): JSX.Element {
  if (shouldExplode) {
    throw new Error('kaboom');
  }
  return <span data-testid="ok">healthy</span>;
}

describe('ErrorBoundary', () => {
  it('renders children when no error is thrown', () => {
    act(() => {
      root.render(
        <ErrorBoundary>
          <Bomb shouldExplode={false} />
        </ErrorBoundary>
      );
    });

    expect(container.querySelector('[data-testid="ok"]')?.textContent).toBe('healthy');
    expect(container.querySelector('.error-boundary')).toBeNull();
  });

  it('catches child render errors and shows the fallback card', () => {
    // Silence React's "uncaught error in render" noise for this single test
    const originalError = console.error;
    console.error = () => undefined;

    try {
      act(() => {
        root.render(
          <ErrorBoundary>
            <Bomb shouldExplode={true} />
          </ErrorBoundary>
        );
      });
    } finally {
      console.error = originalError;
    }

    const card = container.querySelector('.error-boundary-card');
    expect(card).not.toBeNull();
    expect(container.textContent).toContain('kaboom');
    // Reset and reload buttons present
    expect(container.querySelectorAll('.error-boundary-actions button')).toHaveLength(2);
  });

  it('honors the locale prop for title translation', () => {
    const originalError = console.error;
    console.error = () => undefined;

    try {
      act(() => {
        root.render(
          <ErrorBoundary locale="en">
            <Bomb shouldExplode={true} />
          </ErrorBoundary>
        );
      });
    } finally {
      console.error = originalError;
    }

    expect(container.querySelector('.error-boundary-card h2')?.textContent).toBe('Something went wrong');
  });
});
