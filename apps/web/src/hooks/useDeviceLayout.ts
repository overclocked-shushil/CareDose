'use client';

import { useEffect, useState } from 'react';

export type DeviceLayout = 'mobile' | 'tablet' | 'desktop';

export interface DeviceLayoutState {
  layout: DeviceLayout;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isHydrated: boolean;
}

const DESKTOP_QUERY = '(min-width: 1024px)';
const TABLET_QUERY = '(min-width: 768px)';

function getDeviceLayout(): DeviceLayout {
  if (typeof window === 'undefined') {
    return 'desktop';
  }
  if (window.matchMedia(DESKTOP_QUERY).matches) {
    return 'desktop';
  }
  if (window.matchMedia(TABLET_QUERY).matches) {
    return 'tablet';
  }
  return 'mobile';
}

/**
 * Automatically detects the active viewport tier (`mobile` < 768px, `tablet` 768–1023px,
 * `desktop` >= 1024px) using `matchMedia` without triggering SSR hydration mismatches.
 */
export function useDeviceLayout(): DeviceLayoutState {
  const [layout, setLayout] = useState<DeviceLayout>('desktop');
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const desktopMq = window.matchMedia(DESKTOP_QUERY);
    const tabletMq = window.matchMedia(TABLET_QUERY);

    const update = () => {
      setLayout(getDeviceLayout());
    };

    update();
    setIsHydrated(true);

    desktopMq.addEventListener('change', update);
    tabletMq.addEventListener('change', update);
    return () => {
      desktopMq.removeEventListener('change', update);
      tabletMq.removeEventListener('change', update);
    };
  }, []);

  return {
    layout,
    isMobile: layout === 'mobile',
    isTablet: layout === 'tablet',
    isDesktop: layout === 'desktop',
    isHydrated,
  };
}
