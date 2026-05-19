import { useCallback, useState } from 'react';
import type { GuideKind } from '../uiTypes';
import { PRODUCT_GUIDE_SEEN_VERSION_KEY, RELEASE_GUIDE_SEEN_VERSION_KEY } from '../constants';
import type { GuideDefinition } from '../uiTypes';
import { guideDefinition, hasGuideContent } from '../guides';
import { readLocalStorageValue, writeLocalStorageValue } from '../uiUtils';

export interface UseGuidesReturn {
  activeGuideKind: GuideKind | null;
  activeGuide: GuideDefinition | null;
  openGuide: (kind: GuideKind) => void;
  markGuideSeen: (kind: GuideKind) => void;
  setActiveGuideKind: (kind: GuideKind | null) => void;
}

export function useGuides(appVersion: string): UseGuidesReturn {
  const [activeGuideKind, setActiveGuideKind] = useState<GuideKind | null>(null);

  const activeGuide = activeGuideKind ? guideDefinition(activeGuideKind, appVersion || 'dev') : null;

  const markGuideSeen = useCallback(
    (kind: GuideKind): void => {
      if (appVersion && kind !== 'history') {
        const key = kind === 'product' ? PRODUCT_GUIDE_SEEN_VERSION_KEY : RELEASE_GUIDE_SEEN_VERSION_KEY;
        writeLocalStorageValue(key, appVersion, `${kind} guide seen state`);
      }

      setActiveGuideKind(null);
    },
    [appVersion]
  );

  const openGuide = useCallback((kind: GuideKind): void => {
    setActiveGuideKind(kind);
  }, []);

  return {
    activeGuideKind,
    activeGuide,
    openGuide,
    markGuideSeen,
    setActiveGuideKind
  };
}

export function shouldAutoShowGuide(appVersion: string, currentGuideKind: GuideKind | null): GuideKind | null {
  if (!appVersion || currentGuideKind) {
    return null;
  }

  const productSeenVersion = readLocalStorageValue(PRODUCT_GUIDE_SEEN_VERSION_KEY);
  const releaseSeenVersion = readLocalStorageValue(RELEASE_GUIDE_SEEN_VERSION_KEY);

  if (productSeenVersion === null || releaseSeenVersion === null) {
    return null;
  }

  if (productSeenVersion !== appVersion) {
    return 'product';
  }

  if (releaseSeenVersion !== appVersion && hasGuideContent('release', appVersion)) {
    return 'release';
  }

  return null;
}
