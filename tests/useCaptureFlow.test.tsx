// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useCaptureFlow } from '../src/renderer/src/hooks/useCaptureFlow';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  // Provide a minimal stub for clampRegion's window dependency
  Object.assign(window, { innerWidth: 1280, innerHeight: 720 });
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
});

type CaptureFlow = ReturnType<typeof useCaptureFlow>;

function renderUseCaptureFlow(callbacks: {
  onConfirmCapture: ReturnType<typeof vi.fn>;
  onStartCapture: ReturnType<typeof vi.fn>;
}): { current: CaptureFlow } {
  const ref: { current: CaptureFlow | null } = { current: null };

  function Harness(): null {
    const value = useCaptureFlow(callbacks);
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
    throw new Error('useCaptureFlow hook did not initialise');
  }

  return ref as { current: CaptureFlow };
}

describe('useCaptureFlow', () => {
  it('startDragCapture sets active flag and notifies onStartCapture', () => {
    const onConfirmCapture = vi.fn();
    const onStartCapture = vi.fn();
    const ref = renderUseCaptureFlow({ onConfirmCapture, onStartCapture });

    expect(ref.current.isDragCaptureActive).toBe(false);

    act(() => {
      ref.current.startDragCapture();
    });

    expect(ref.current.isDragCaptureActive).toBe(true);
    expect(onStartCapture).toHaveBeenCalledTimes(1);
  });

  it('handleDragCapture rounds coordinates and switches to pending', () => {
    const onConfirmCapture = vi.fn();
    const onStartCapture = vi.fn();
    const ref = renderUseCaptureFlow({ onConfirmCapture, onStartCapture });

    act(() => {
      ref.current.startDragCapture();
      ref.current.handleDragCapture({ x: 12.4, y: 18.6, width: 120.9, height: 200.1 });
    });

    expect(ref.current.isDragCaptureActive).toBe(false);
    expect(ref.current.pendingCaptureRegion).toMatchObject({
      x: 12,
      y: 19,
      width: 121,
      height: 200
    });
  });

  it('confirmPendingCapture invokes the confirm callback with the last region', () => {
    const onConfirmCapture = vi.fn();
    const onStartCapture = vi.fn();
    const ref = renderUseCaptureFlow({ onConfirmCapture, onStartCapture });

    act(() => {
      ref.current.startDragCapture();
      ref.current.handleDragCapture({ x: 50, y: 50, width: 200, height: 200 });
      ref.current.confirmPendingCapture();
    });

    expect(onConfirmCapture).toHaveBeenCalledTimes(1);
    expect(onConfirmCapture.mock.calls[0][0]).toMatchObject({
      x: 50,
      y: 50,
      width: 200,
      height: 200
    });
    expect(ref.current.pendingCaptureRegion).toBeNull();
  });

  it('confirmPendingCapture is a no-op when nothing is pending', () => {
    const onConfirmCapture = vi.fn();
    const onStartCapture = vi.fn();
    const ref = renderUseCaptureFlow({ onConfirmCapture, onStartCapture });

    act(() => {
      ref.current.confirmPendingCapture();
    });

    expect(onConfirmCapture).not.toHaveBeenCalled();
  });

  it('cancelPendingCapture clears the pending region', () => {
    const onConfirmCapture = vi.fn();
    const onStartCapture = vi.fn();
    const ref = renderUseCaptureFlow({ onConfirmCapture, onStartCapture });

    act(() => {
      ref.current.startDragCapture();
      ref.current.handleDragCapture({ x: 50, y: 50, width: 200, height: 200 });
    });
    expect(ref.current.pendingCaptureRegion).not.toBeNull();

    act(() => {
      ref.current.cancelPendingCapture();
    });
    expect(ref.current.pendingCaptureRegion).toBeNull();
  });

  it('callback refs stay stable across rerenders (no useCallback drop)', () => {
    const captures: CaptureFlow[] = [];

    function PropsHarness({ callbacks }: { callbacks: { onConfirmCapture: () => void; onStartCapture: () => void } }): null {
      const value = useCaptureFlow(callbacks);
      captures.push(value);
      return null;
    }

    const callbacksA = { onConfirmCapture: vi.fn(), onStartCapture: vi.fn() };
    act(() => {
      root.render(<PropsHarness callbacks={callbacksA} />);
    });

    const firstStart = captures[captures.length - 1].startDragCapture;
    const firstConfirm = captures[captures.length - 1].confirmPendingCapture;

    // Re-render the same component with a fresh callbacks object. Without the
    // callbacksRef indirection, every render would rebuild startDragCapture
    // because its useCallback dep on `callbacks` changed identity.
    const callbacksB = { onConfirmCapture: vi.fn(), onStartCapture: vi.fn() };
    act(() => {
      root.render(<PropsHarness callbacks={callbacksB} />);
    });

    const latest = captures[captures.length - 1];
    expect(latest.startDragCapture).toBe(firstStart);
    expect(latest.confirmPendingCapture).toBe(firstConfirm);

    // And the new callbacks are actually used: invoking startDragCapture
    // should fire callbacksB, not callbacksA.
    act(() => {
      latest.startDragCapture();
    });
    expect(callbacksB.onStartCapture).toHaveBeenCalledTimes(1);
    expect(callbacksA.onStartCapture).not.toHaveBeenCalled();
  });
});
