import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, LOCAL_HISTORY_STORAGE_KEY } from '../src/renderer/src/constants';
import { loadLocalHistory, saveLocalHistory, upsertLocalHistoryItem } from '../src/renderer/src/localHistory';

function installLocalStorage(storage: Pick<Storage, 'getItem' | 'setItem'>): void {
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true
  });
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'localStorage');
  vi.restoreAllMocks();
});

describe('local history persistence', () => {
  it('loads and saves local history through safe storage access', () => {
    const values = new Map<string, string>();
    installLocalStorage({
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => {
        values.set(key, value);
      }
    });

    const items = upsertLocalHistoryItem([], {
      id: 'history-1',
      appVersion: '1.4.0',
      settings: {
        ...DEFAULT_SETTINGS,
        model: 'model-a',
        providerId: 'provider-a',
        apiKey: 'secret-api-key',
        proxyToken: 'secret-proxy-token'
      },
      turns: [
        {
          id: 'turn-user',
          role: 'user',
          content: 'Find the derivative of x^2.'
        },
        {
          id: 'turn-assistant',
          role: 'assistant',
          content: 'The derivative is 2x.'
        }
      ]
    });

    saveLocalHistory(items);

    const stored = values.get(LOCAL_HISTORY_STORAGE_KEY) || '';
    expect(stored).toContain('model-a');
    expect(stored).not.toContain('secret-api-key');
    expect(stored).not.toContain('secret-proxy-token');
    expect(loadLocalHistory()).toHaveLength(1);
    expect(loadLocalHistory()[0]?.id).toBe('history-1');
  });

  it('does not throw when localStorage is unavailable', () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    installLocalStorage({
      getItem: () => {
        throw new Error('storage disabled');
      },
      setItem: () => {
        throw new Error('quota exceeded');
      }
    });

    expect(loadLocalHistory()).toEqual([]);
    expect(() =>
      saveLocalHistory([
        {
          id: 'history-1',
          title: 'Saved answer',
          createdAt: '2026-05-18T00:00:00.000Z',
          updatedAt: '2026-05-18T00:00:00.000Z',
          appVersion: '1.4.0',
          model: 'model-a',
          providerId: 'provider-a',
          inputMode: 'image',
          language: 'en',
          turns: [
            {
              id: 'turn-user',
              role: 'user',
              content: 'Question'
            }
          ]
        }
      ])
    ).not.toThrow();
    expect(warning).toHaveBeenCalledWith(expect.stringContaining('local history'));
  });
});
