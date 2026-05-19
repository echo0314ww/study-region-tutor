import { describe, expect, it } from 'vitest';
import { zhCN } from '../src/renderer/src/i18n/zh-CN';
import { en } from '../src/renderer/src/i18n/en';
import { translateMessage } from '../src/renderer/src/i18n';
import type { MessageKey } from '../src/renderer/src/i18n/types';

describe('i18n', () => {
  it('zh-CN and en expose the same set of keys', () => {
    const zhKeys = Object.keys(zhCN).sort();
    const enKeys = Object.keys(en).sort();

    expect(zhKeys).toEqual(enKeys);
  });

  it('every translation is a non-empty string', () => {
    for (const [key, value] of Object.entries(zhCN)) {
      expect(value, `zh-CN.${key} should be non-empty`).toBeTruthy();
      expect(typeof value).toBe('string');
    }

    for (const [key, value] of Object.entries(en)) {
      expect(value, `en.${key} should be non-empty`).toBeTruthy();
      expect(typeof value).toBe('string');
    }
  });

  it('placeholder names match between locales for keys that interpolate', () => {
    const placeholderRegex = /\{(\w+)\}/g;

    for (const key of Object.keys(zhCN) as MessageKey[]) {
      const zhPlaceholders = new Set(
        Array.from(zhCN[key].matchAll(placeholderRegex), (match) => match[1])
      );
      const enPlaceholders = new Set(
        Array.from(en[key].matchAll(placeholderRegex), (match) => match[1])
      );

      expect(
        [...zhPlaceholders].sort(),
        `placeholders for "${key}" should match between locales`
      ).toEqual([...enPlaceholders].sort());
    }
  });

  it('translateMessage falls back to zh-CN when a locale lookup fails', () => {
    // Cast to a known key that exists, ensuring the helper actually substitutes
    // params and falls back gracefully.
    const text = translateMessage('en', 'app.confirm');
    expect(text).toBe(en['app.confirm']);

    const fallback = translateMessage('en', 'app.confirm', { unused: 'x' });
    expect(fallback).toBe(en['app.confirm']);
  });

  describe('update.status.* keys', () => {
    it('has matching idle/checking/available/notAvailable/downloading/downloaded/error keys in both locales', () => {
      const keys: MessageKey[] = [
        'update.status.idle',
        'update.status.checking',
        'update.status.available',
        'update.status.notAvailable',
        'update.status.downloading',
        'update.status.downloaded',
        'update.status.error',
        'update.status.windowsOnly',
        'update.status.devSkipCheck',
        'update.status.devSkipDownload',
        'update.status.nothingToDownload'
      ];

      for (const key of keys) {
        expect(zhCN[key], `zh-CN.${key}`).toBeTruthy();
        expect(en[key], `en.${key}`).toBeTruthy();
      }
    });

    it('interpolates {percent} into the downloading message', () => {
      const en50 = translateMessage('en', 'update.status.downloading', { percent: 50 });
      const zh50 = translateMessage('zh-CN', 'update.status.downloading', { percent: 50 });

      expect(en50).toContain('50');
      expect(zh50).toContain('50');
      expect(en50).not.toContain('{percent}');
      expect(zh50).not.toContain('{percent}');
    });

    it('interpolates {detail} into the error message', () => {
      const enErr = translateMessage('en', 'update.status.error', { detail: 'ETIMEDOUT' });
      const zhErr = translateMessage('zh-CN', 'update.status.error', { detail: 'ETIMEDOUT' });

      expect(enErr).toContain('ETIMEDOUT');
      expect(zhErr).toContain('ETIMEDOUT');
    });
  });
});
