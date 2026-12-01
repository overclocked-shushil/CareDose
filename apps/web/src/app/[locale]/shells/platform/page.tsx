'use client';

import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { usePlatformWorkspace } from '@/components/shared/usePlatformWorkspace';
import { PlatformMobileView } from '@/components/mobile/PlatformMobileView';
import { PlatformTabletView } from '@/components/tablet/PlatformTabletView';
import { PlatformDesktopView } from '@/components/desktop/PlatformDesktopView';

export default function PlatformShellPage() {
  const state = usePlatformWorkspace();

  return (
    <DeviceAdaptiveSwitch
      mobile={() => <PlatformMobileView state={state} />}
      tablet={() => <PlatformTabletView state={state} />}
      desktop={() => <PlatformDesktopView state={state} />}
    />
  );
}
