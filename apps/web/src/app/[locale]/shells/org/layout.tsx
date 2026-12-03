'use client';

import type { ReactNode } from 'react';
import { OrgWorkspaceProvider } from '@/components/shared/useOrgWorkspace';
import { OrgShellFrame } from '@/components/shared/OrgShellFrame';

export default function OrgShellLayout({ children }: { children: ReactNode }) {
  return (
    <OrgWorkspaceProvider>
      <OrgShellFrame>{children}</OrgShellFrame>
    </OrgWorkspaceProvider>
  );
}
