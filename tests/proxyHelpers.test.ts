import { describe, expect, it } from 'vitest';

interface ProxyHelpersModule {
  resolveBindHost: (env: Record<string, string | undefined>) => string;
  shouldHideHealthDetails: (env: Record<string, string | undefined>) => boolean;
  shouldLogAccess: (env: Record<string, string | undefined>) => boolean;
  validateModelsPayload: (payload: unknown) => void;
}

async function loadProxyHelpers(): Promise<ProxyHelpersModule> {
  // @ts-expect-error proxy-helpers is plain ESM imported by both the proxy server and tests.
  return import('../server/proxy-helpers.mjs');
}

describe('proxy helpers', () => {
  describe('resolveBindHost', () => {
    it('defaults to 0.0.0.0 when env is empty', async () => {
      const { resolveBindHost } = await loadProxyHelpers();
      expect(resolveBindHost({})).toBe('0.0.0.0');
      expect(resolveBindHost({ TUTOR_PROXY_BIND_HOST: '' })).toBe('0.0.0.0');
      expect(resolveBindHost({ TUTOR_PROXY_BIND_HOST: '   ' })).toBe('0.0.0.0');
    });

    it('uses the configured host when provided', async () => {
      const { resolveBindHost } = await loadProxyHelpers();
      expect(resolveBindHost({ TUTOR_PROXY_BIND_HOST: '127.0.0.1' })).toBe('127.0.0.1');
      expect(resolveBindHost({ TUTOR_PROXY_BIND_HOST: '  ::1  ' })).toBe('::1');
    });
  });

  describe('shouldHideHealthDetails', () => {
    it('returns false by default', async () => {
      const { shouldHideHealthDetails } = await loadProxyHelpers();
      expect(shouldHideHealthDetails({})).toBe(false);
      expect(shouldHideHealthDetails({ TUTOR_PROXY_HIDE_HEALTH_DETAILS: '' })).toBe(false);
      expect(shouldHideHealthDetails({ TUTOR_PROXY_HIDE_HEALTH_DETAILS: 'no' })).toBe(false);
    });

    it('accepts common truthy strings (case-insensitive)', async () => {
      const { shouldHideHealthDetails } = await loadProxyHelpers();
      for (const value of ['1', 'true', 'TRUE', 'yes', 'YES', 'on', 'On']) {
        expect(shouldHideHealthDetails({ TUTOR_PROXY_HIDE_HEALTH_DETAILS: value })).toBe(true);
      }
    });
  });

  describe('shouldLogAccess', () => {
    it('defaults to true when unset', async () => {
      const { shouldLogAccess } = await loadProxyHelpers();
      expect(shouldLogAccess({})).toBe(true);
      expect(shouldLogAccess({ TUTOR_PROXY_ACCESS_LOG: '' })).toBe(true);
    });

    it('respects explicit on/off values', async () => {
      const { shouldLogAccess } = await loadProxyHelpers();
      expect(shouldLogAccess({ TUTOR_PROXY_ACCESS_LOG: '1' })).toBe(true);
      expect(shouldLogAccess({ TUTOR_PROXY_ACCESS_LOG: 'true' })).toBe(true);
      expect(shouldLogAccess({ TUTOR_PROXY_ACCESS_LOG: '0' })).toBe(false);
      expect(shouldLogAccess({ TUTOR_PROXY_ACCESS_LOG: 'false' })).toBe(false);
      expect(shouldLogAccess({ TUTOR_PROXY_ACCESS_LOG: 'off' })).toBe(false);
    });
  });

  describe('validateModelsPayload', () => {
    it('accepts a well-formed payload', async () => {
      const { validateModelsPayload } = await loadProxyHelpers();
      expect(() => validateModelsPayload({ providerId: 'openai' })).not.toThrow();
    });

    it('rejects non-object payloads', async () => {
      const { validateModelsPayload } = await loadProxyHelpers();
      expect(() => validateModelsPayload(null)).toThrow(/JSON object/);
      expect(() => validateModelsPayload('x')).toThrow(/JSON object/);
      expect(() => validateModelsPayload(42)).toThrow(/JSON object/);
    });

    it('rejects missing or non-string providerId', async () => {
      const { validateModelsPayload } = await loadProxyHelpers();
      expect(() => validateModelsPayload({})).toThrow(/providerId/);
      expect(() => validateModelsPayload({ providerId: '' })).toThrow(/providerId/);
      expect(() => validateModelsPayload({ providerId: '   ' })).toThrow(/providerId/);
      expect(() => validateModelsPayload({ providerId: 123 })).toThrow(/providerId/);
    });

    it('rejects providerId over 256 characters', async () => {
      const { validateModelsPayload } = await loadProxyHelpers();
      expect(() => validateModelsPayload({ providerId: 'a'.repeat(257) })).toThrow(/256/);
    });

    it('attaches a 400 status to validation errors', async () => {
      const { validateModelsPayload } = await loadProxyHelpers();
      try {
        validateModelsPayload({});
        throw new Error('did not throw');
      } catch (error) {
        const err = error as { status?: number; message: string };
        expect(err.status).toBe(400);
      }
    });
  });
});
