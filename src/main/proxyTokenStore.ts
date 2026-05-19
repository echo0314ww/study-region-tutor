import { app, safeStorage } from 'electron';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

interface StoredProxyToken {
  version: 1;
  encrypted: boolean;
  value: string;
}

const STORE_FILE = 'proxy-token.json';

interface TokenCacheEntry {
  mtimeMs: number;
  token: string;
}

let tokenCache: TokenCacheEntry | null = null;

function storePath(): string {
  return join(app.getPath('userData'), STORE_FILE);
}

function invalidateTokenCache(): void {
  tokenCache = null;
}

function readStoredToken(): StoredProxyToken | undefined {
  const path = storePath();

  if (!existsSync(path)) {
    return undefined;
  }

  try {
    const data = JSON.parse(readFileSync(path, 'utf8')) as Partial<StoredProxyToken>;

    if (data.version !== 1 || typeof data.encrypted !== 'boolean' || typeof data.value !== 'string') {
      return undefined;
    }

    return {
      version: 1,
      encrypted: data.encrypted,
      value: data.value
    };
  } catch {
    return undefined;
  }
}

export function getSavedProxyToken(): string {
  const path = storePath();
  let mtimeMs = 0;

  try {
    mtimeMs = statSync(path).mtimeMs;
  } catch {
    invalidateTokenCache();
    return '';
  }

  if (tokenCache && tokenCache.mtimeMs === mtimeMs) {
    return tokenCache.token;
  }

  const stored = readStoredToken();

  if (!stored?.value) {
    tokenCache = { mtimeMs, token: '' };
    return '';
  }

  try {
    let token = '';

    if (stored.encrypted) {
      if (!safeStorage.isEncryptionAvailable()) {
        tokenCache = { mtimeMs, token: '' };
        return '';
      }

      token = safeStorage.decryptString(Buffer.from(stored.value, 'base64')).trim();
    } else {
      token = Buffer.from(stored.value, 'base64').toString('utf8').trim();
    }

    tokenCache = { mtimeMs, token };
    return token;
  } catch {
    tokenCache = { mtimeMs, token: '' };
    return '';
  }
}

export function hasSavedProxyToken(): boolean {
  return Boolean(getSavedProxyToken());
}

export function savedProxyTokenStorageStatus(): 'none' | 'encrypted' | 'encoded' | 'unavailable' {
  const stored = readStoredToken();

  if (!stored?.value) {
    return 'none';
  }

  if (stored.encrypted) {
    return safeStorage.isEncryptionAvailable() ? 'encrypted' : 'unavailable';
  }

  return 'encoded';
}

export type ProxyTokenSaveResult = 'encrypted' | 'encoded' | 'cleared';

export function saveProxyToken(token: string): ProxyTokenSaveResult {
  const trimmed = token.trim();

  if (!trimmed) {
    clearSavedProxyToken();
    return 'cleared';
  }

  const encrypted = safeStorage.isEncryptionAvailable();

  if (!encrypted) {
    console.warn('[proxy-token] safeStorage unavailable; storing token base64-encoded only (not encrypted).');
  }

  const value = encrypted
    ? safeStorage.encryptString(trimmed).toString('base64')
    : Buffer.from(trimmed, 'utf8').toString('base64');
  const path = storePath();

  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(
    path,
    `${JSON.stringify(
      {
        version: 1,
        encrypted,
        value
      } satisfies StoredProxyToken,
      null,
      2
    )}\n`,
    { encoding: 'utf8', mode: 0o600 }
  );

  invalidateTokenCache();
  return encrypted ? 'encrypted' : 'encoded';
}

export function clearSavedProxyToken(): void {
  rmSync(storePath(), { force: true });
  invalidateTokenCache();
}
