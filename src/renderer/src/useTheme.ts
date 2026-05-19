import { useEffect } from 'react';
import type { FontScaleSetting, ThemeSetting } from '../../shared/types';

const FONT_SCALE_VALUES: Record<FontScaleSetting, string> = {
  small: '0.875',
  normal: '1',
  large: '1.125',
  'extra-large': '1.25'
};

export function useTheme(theme: ThemeSetting, fontScale?: FontScaleSetting): void {
  useEffect(() => {
    const root = document.documentElement;

    const applyTheme = (resolved: 'light' | 'dark' | 'high-contrast'): void => {
      root.dataset.theme = resolved;
    };

    if (theme === 'high-contrast') {
      applyTheme('high-contrast');
      return;
    }

    if (theme !== 'system') {
      applyTheme(theme);
      return;
    }

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    applyTheme(mq.matches ? 'dark' : 'light');

    const handler = (event: MediaQueryListEvent): void => {
      applyTheme(event.matches ? 'dark' : 'light');
    };

    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    const value = FONT_SCALE_VALUES[fontScale ?? 'normal'] ?? FONT_SCALE_VALUES.normal;
    root.style.setProperty('--font-scale', value);

    return () => {
      // Don't clear: stays until next setting takes effect; reset only on full
      // reload. Keeping the var around avoids a flash to default size.
    };
  }, [fontScale]);
}
