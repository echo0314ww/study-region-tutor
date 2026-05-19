import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, PROXY_TOKEN_INVALID_MESSAGE } from '../src/renderer/src/constants';
import { translateMessage } from '../src/renderer/src/i18n';
import type { MessageKey } from '../src/renderer/src/i18n';
import { stampProxyTokenInvalid } from '../src/shared/errors';
import {
  cleanProxyTokenInvalidMessage,
  effectiveProxyUrl,
  isProxyTokenInvalidMessage,
  settingsWithEffectiveProxyUrl
} from '../src/renderer/src/uiUtils';

describe('renderer ui utilities', () => {
  it('replaces every repeated i18n placeholder occurrence', () => {
    expect(translateMessage('en', '{value}/{value}' as MessageKey, { value: 'same' })).toBe('same/same');
  });

  it('uses runtime proxy fallback when proxy settings do not contain a manual URL', () => {
    const proxySettings = {
      ...DEFAULT_SETTINGS,
      apiConnectionMode: 'proxy' as const,
      proxyUrl: ''
    };

    expect(effectiveProxyUrl(proxySettings, 'https://proxy.example')).toBe('https://proxy.example');
    expect(settingsWithEffectiveProxyUrl(proxySettings, 'https://proxy.example').proxyUrl).toBe('https://proxy.example');
  });

  it('keeps manual proxy URL ahead of runtime fallback', () => {
    const proxySettings = {
      ...DEFAULT_SETTINGS,
      apiConnectionMode: 'proxy' as const,
      proxyUrl: 'https://manual.example'
    };

    expect(effectiveProxyUrl(proxySettings, 'https://proxy.example')).toBe('https://manual.example');
  });

  it('does not add proxy URL to direct API settings', () => {
    const directSettings = {
      ...DEFAULT_SETTINGS,
      apiConnectionMode: 'direct' as const,
      proxyUrl: ''
    };

    expect(settingsWithEffectiveProxyUrl(directSettings, 'https://proxy.example')).toBe(directSettings);
  });

  it('detects proxy token invalid by marker (locale-independent) and legacy zh message', () => {
    expect(isProxyTokenInvalidMessage(stampProxyTokenInvalid('Token expired (English)'))).toBe(true);
    expect(isProxyTokenInvalidMessage(PROXY_TOKEN_INVALID_MESSAGE)).toBe(true);
    expect(isProxyTokenInvalidMessage('Just a network error')).toBe(false);
  });

  it('cleanProxyTokenInvalidMessage strips the marker for display', () => {
    expect(cleanProxyTokenInvalidMessage(stampProxyTokenInvalid('Token expired'))).toBe('Token expired');
    expect(cleanProxyTokenInvalidMessage('Plain message')).toBe('Plain message');
  });
});
