// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { UpdateBox } from '../src/renderer/src/components/UpdateBox';
import { LocaleContext } from '../src/renderer/src/i18n';
import type { UpdateStatusEvent } from '../src/shared/types';

let container: HTMLDivElement;
let root: Root;
const checkForUpdates = vi.fn();
const downloadUpdate = vi.fn();
const installUpdate = vi.fn();

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);

  checkForUpdates.mockReset();
  downloadUpdate.mockReset();
  installUpdate.mockReset();

  (globalThis as unknown as { window: typeof window }).window = window;
  Object.assign(window, {
    studyTutor: {
      checkForUpdates,
      downloadUpdate,
      installUpdate
    }
  });
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
});

function render(status: UpdateStatusEvent, locale: 'zh-CN' | 'en' = 'en'): void {
  act(() => {
    root.render(
      <LocaleContext.Provider value={locale}>
        <UpdateBox updateStatus={status} appVersion="1.4.0" />
      </LocaleContext.Provider>
    );
  });
}

function clickButton(text: RegExp): void {
  const buttons = Array.from(container.querySelectorAll('button')) as HTMLButtonElement[];
  const target = buttons.find((button) => text.test(button.textContent || ''));
  if (!target) {
    throw new Error(`Could not find button matching ${text}; saw: ${buttons.map((b) => b.textContent).join('|')}`);
  }
  act(() => {
    target.click();
  });
}

describe('UpdateBox', () => {
  it('prefers messageKey when present (locale-aware)', () => {
    render({ status: 'checking', message: '正在检查 GitHub Releases 上的新版本。', messageKey: 'update.status.checking' }, 'en');
    expect(container.textContent).toContain('Checking GitHub Releases');
    expect(container.textContent).not.toContain('正在检查');
  });

  it('falls back to literal message when no messageKey', () => {
    render({ status: 'error', message: 'Custom legacy error' }, 'en');
    expect(container.textContent).toContain('Custom legacy error');
  });

  it('interpolates downloading percent', () => {
    render({
      status: 'downloading',
      message: '正在下载更新：50%。',
      messageKey: 'update.status.downloading',
      messageParams: { percent: 50 }
    }, 'en');
    expect(container.textContent).toContain('Downloading update: 50%');
  });

  it('Check-for-updates button triggers IPC', () => {
    render({ status: 'idle', message: '', messageKey: 'update.status.idle' }, 'en');
    clickButton(/check/i);
    expect(checkForUpdates).toHaveBeenCalledTimes(1);
  });

  it('Download button is hidden in idle state, shown when available', () => {
    render({ status: 'idle', message: '', messageKey: 'update.status.idle' }, 'en');
    const idleButtons = Array.from(container.querySelectorAll('button')) as HTMLButtonElement[];
    expect(idleButtons.some((b) => /update now/i.test(b.textContent || ''))).toBe(false);

    render({ status: 'available', message: '', messageKey: 'update.status.available', version: '1.5.0' }, 'en');
    clickButton(/update now/i);
    expect(downloadUpdate).toHaveBeenCalledTimes(1);
  });

  it('Install button appears after download completes', () => {
    render({ status: 'downloaded', message: '', messageKey: 'update.status.downloaded' }, 'en');
    clickButton(/restart to install/i);
    expect(installUpdate).toHaveBeenCalledTimes(1);
  });

  it('marks the status text as danger when status is error', () => {
    render({ status: 'error', message: 'failed', messageKey: 'update.status.error', messageParams: { detail: 'ETIMEDOUT' } }, 'en');
    const status = container.querySelector('.model-status.danger');
    expect(status).not.toBeNull();
    expect(status?.textContent).toContain('ETIMEDOUT');
  });
});
