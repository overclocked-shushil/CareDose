'use client';

import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { useNurseWorkspace } from '@/components/shared/useNurseWorkspace';
import { NurseMobileView } from '@/components/mobile/NurseMobileView';
import { NurseTabletView } from '@/components/tablet/NurseTabletView';
import { NurseDesktopView } from '@/components/desktop/NurseDesktopView';

export default function NurseShellPage() {
  const state = useNurseWorkspace();

  return (
    <DeviceAdaptiveSwitch
      mobile={() => <NurseMobileView state={state} />}
      tablet={() => <NurseTabletView state={state} />}
      desktop={() => <NurseDesktopView state={state} />}
    />
  );
}
