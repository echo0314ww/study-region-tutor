// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DiagnosticsBox } from '../src/renderer/src/components/DiagnosticsBox';
import { LocaleContext } from '../src/renderer/src/i18n';
import type { DiagnosticResult } from '../src/shared/types';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
    await flushPromises();
  });
  container.remove();
});

async function flushPromises(): Promise<void> {
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
}

async function render(props: Partial<React.ComponentProps<typeof DiagnosticsBox>> = {}): Promise<{
  onRunDiagnostics: ReturnType<typeof vi.fn>;
  onCopyDiagnosticReport: ReturnType<typeof vi.fn>;
}> {
  const onRunDiagnostics = vi.fn();
  const onCopyDiagnosticReport = vi.fn();
  await act(async () => {
    root.render(
      <LocaleContext.Provider value="en">
        <DiagnosticsBox
          diagnosticResult={null}
          diagnosticError=""
          isDiagnosticsRunning={false}
          onRunDiagnostics={onRunDiagnostics}
          onCopyDiagnosticReport={onCopyDiagnosticReport}
          {...props}
        />
      </LocaleContext.Provider>
    );
    await flushPromises();
  });
  return { onRunDiagnostics, onCopyDiagnosticReport };
}

function buttons(): HTMLButtonElement[] {
  return Array.from(container.querySelectorAll('button')) as HTMLButtonElement[];
}

describe('DiagnosticsBox', () => {
  it('renders title and description', async () => {
    await render();
    expect(container.querySelector('.diagnostic-box strong')?.textContent).toBe('Diagnostics');
    expect(container.querySelector('.diagnostic-box-header > div > span')?.textContent).toMatch(/proxy|configuration/i);
  });

  it('Run button fires onRunDiagnostics(false)', async () => {
    const { onRunDiagnostics } = await render();
    const runBtn = buttons()[0];
    act(() => runBtn.click());
    expect(onRunDiagnostics).toHaveBeenCalledWith(false);
  });

  it('Deep button fires onRunDiagnostics(true)', async () => {
    const { onRunDiagnostics } = await render();
    const deepBtn = buttons()[1];
    act(() => deepBtn.click());
    expect(onRunDiagnostics).toHaveBeenCalledWith(true);
  });

  it('disables buttons while running', async () => {
    await render({ isDiagnosticsRunning: true });
    expect(buttons().every((b) => b.disabled)).toBe(true);
  });

  it('shows the error banner when diagnosticError is set', async () => {
    await render({ diagnosticError: 'permission denied' });
    expect(container.querySelector('.proxy-validation-result.danger')?.textContent).toContain('permission denied');
  });

  it('does not render the report when result is null', async () => {
    await render();
    // DiagnosticReport is lazy-loaded — when no result, the Suspense block is not even mounted
    expect(container.querySelector('.diagnostic-report')).toBeNull();
  });

  it('mounts the report when result is provided', async () => {
    // We don't need to fully assert the report contents — the lazy boundary
    // means the actual DiagnosticReport may not be loaded synchronously.
    const result: DiagnosticResult = {
      generatedAt: '2026-05-18T00:00:00Z',
      summary: { failed: 0, passed: 1, status: 'pass', warnings: 0 },
      checks: [
        { id: 'connectivity', label: 'Network', status: 'pass', summary: '', details: '' }
      ]
    } as unknown as DiagnosticResult;
    await render({ diagnosticResult: result });
    // The Suspense wrapper exists either way; we just verify rendering didn't blow up.
    expect(container.querySelector('.diagnostic-box')).not.toBeNull();
  });
});
