'use client';

import type { ReactNode } from 'react';
import { LoadingState } from '@caredose/ui';
import { useDeviceLayout } from '@/hooks/useDeviceLayout';

export interface DeviceAdaptiveSwitchProps {
  mobile: () => ReactNode;
  tablet: () => ReactNode;
  desktop: () => ReactNode;
}

/**
 * Renders the dedicated presentation tree for the active viewport tier
 * (`mobile`, `tablet`, or `desktop`) while keeping SSR/hydration deterministic.
 */
export function DeviceAdaptiveSwitch({ mobile, tablet, desktop }: DeviceAdaptiveSwitchProps) {
  const { layout, isHydrated } = useDeviceLayout();

  if (!isHydrated) {
    return (
      <div className="min-h-dvh bg-background flex items-center justify-center p-6">
        <LoadingState label="Loading workspace..." className="w-full max-w-md" />
      </div>
    );
  }

  if (layout === 'mobile') {
    return <>{mobile()}</>;
  }
  if (layout === 'tablet') {
    return <>{tablet()}</>;
  }
  return <>{desktop()}</>;
}
