'use client';

import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { useFamilyWorkspace } from '@/components/shared/useFamilyWorkspace';
import { FamilyMobileView } from '@/components/mobile/FamilyMobileView';
import { FamilyTabletView } from '@/components/tablet/FamilyTabletView';
import { FamilyDesktopView } from '@/components/desktop/FamilyDesktopView';

export default function FamilyShellPage() {
  const state = useFamilyWorkspace();

  return (
    <DeviceAdaptiveSwitch
      mobile={() => <FamilyMobileView state={state} />}
      tablet={() => <FamilyTabletView state={state} />}
      desktop={() => <FamilyDesktopView state={state} />}
    />
  );
}
