'use client';

import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { useOrgWorkspace } from '@/components/shared/useOrgWorkspace';
import { OrgMobileView } from '@/components/mobile/OrgMobileView';
import { OrgTabletView } from '@/components/tablet/OrgTabletView';
import { OrgDesktopView } from '@/components/desktop/OrgDesktopView';

export default function OrgShellPage() {
  const state = useOrgWorkspace();

  return (
    <DeviceAdaptiveSwitch
      mobile={() => <OrgMobileView state={state} />}
      tablet={() => <OrgTabletView state={state} />}
      desktop={() => <OrgDesktopView state={state} />}
    />
  );
}
