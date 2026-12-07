'use client';

import type { ReactNode } from 'react';
import { ProtectedShellGate } from '@/components/auth/ProtectedShellGate';
import { OrgWorkspaceProvider } from '@/components/shared/useOrgWorkspace';
import { OrgShellFrame } from '@/components/shared/OrgShellFrame';

export default function OrgShellLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedShellGate allowedRoles={['org_admin']}>
      <OrgWorkspaceProvider>
        <OrgShellFrame>{children}</OrgShellFrame>
      </OrgWorkspaceProvider>
    </ProtectedShellGate>
  );
}
