// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useDiagnostics, type UseDiagnosticsReturn } from '../src/renderer/src/hooks/useDiagnostics';
import { DEFAULT_SETTINGS } from '../src/renderer/src/constants';
import type { DiagnosticResult } from '../src/shared/types';

let container: HTMLDivElement;
let root: Root;
let runDiagnosticsMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);

  runDiagnosticsMock = vi.fn();
  Object.assign(window, {
    studyTutor: {
      runDiagnostics: runDiagnosticsMock
    }
  });
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
});

function renderHook(): { current: UseDiagnosticsReturn } {
  const ref: { current: UseDiagnosticsReturn | null } = { current: null };
  function Harness(): null {
    ref.current = useDiagnostics(DEFAULT_SETTINGS, '1.4.0');
    return null;
  }
  act(() => {
    root.render(<Harness />);
  });
  if (!ref.current) {
    throw new Error('useDiagnostics did not initialise');
  }
  return ref as { current: UseDiagnosticsReturn };
}

describe('useDiagnostics', () => {
  it('initial state: no result, no error, not running', () => {
    const { current } = renderHook();
    expect(current.diagnosticResult).toBeNull();
    expect(current.diagnosticError).toBe('');
    expect(current.isDiagnosticsRunning).toBe(false);
  });

  it('runSettingsDiagnostics sets isDiagnosticsRunning while in flight', async () => {
    let resolve!: (value: DiagnosticResult) => void;
    runDiagnosticsMock.mockReturnValue(
      new Promise<DiagnosticResult>((r) => {
        resolve = r;
      })
    );

    const ref = renderHook();
    let pending!: Promise<void>;
    act(() => {
      pending = ref.current.runSettingsDiagnostics();
    });
    expect(ref.current.isDiagnosticsRunning).toBe(true);

    const fakeResult = { summary: { failed: 0, passed: 1, warnings: 0, status: 'pass' } } as unknown as DiagnosticResult;
    await act(async () => {
      resolve(fakeResult);
      await pending;
    });

    expect(ref.current.isDiagnosticsRunning).toBe(false);
    expect(ref.current.diagnosticResult).toBe(fakeResult);
    expect(ref.current.diagnosticError).toBe('');
  });

  it('errors from main are stored as diagnosticError', async () => {
    runDiagnosticsMock.mockRejectedValue(new Error('boom'));
    const ref = renderHook();
    await act(async () => {
      await ref.current.runSettingsDiagnostics();
    });
    expect(ref.current.diagnosticError).toBe('boom');
    expect(ref.current.diagnosticResult).toBeNull();
  });

  it('deepCheck=true forwarded to IPC payload', async () => {
    runDiagnosticsMock.mockResolvedValue({ summary: { status: 'pass' } } as unknown as DiagnosticResult);
    const ref = renderHook();
    await act(async () => {
      await ref.current.runSettingsDiagnostics(true);
    });
    expect(runDiagnosticsMock).toHaveBeenCalled();
    const arg = runDiagnosticsMock.mock.calls[0][0];
    expect(arg.deepCheck).toBe(true);
    expect(arg.appVersion).toBe('1.4.0');
  });

  it('a second run clears the previous result before starting', async () => {
    runDiagnosticsMock.mockResolvedValueOnce({ summary: { status: 'pass' } } as unknown as DiagnosticResult);
    const ref = renderHook();
    await act(async () => {
      await ref.current.runSettingsDiagnostics();
    });
    expect(ref.current.diagnosticResult).not.toBeNull();

    // Make the second call hang so we can observe the transient state.
    let resolve!: (value: DiagnosticResult) => void;
    runDiagnosticsMock.mockReturnValue(
      new Promise<DiagnosticResult>((r) => {
        resolve = r;
      })
    );

    let pending!: Promise<void>;
    act(() => {
      pending = ref.current.runSettingsDiagnostics();
    });
    expect(ref.current.diagnosticResult).toBeNull();
    expect(ref.current.isDiagnosticsRunning).toBe(true);

    await act(async () => {
      resolve({ summary: { status: 'pass' } } as unknown as DiagnosticResult);
      await pending;
    });
  });
});
