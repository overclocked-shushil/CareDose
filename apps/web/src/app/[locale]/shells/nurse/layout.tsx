'use client';

import type { ReactNode } from 'react';
import { ProtectedShellGate } from '@/components/auth/ProtectedShellGate';
import { NurseWorkspaceProvider } from '@/components/shared/useNurseWorkspace';
import { NurseShellFrame } from '@/components/shared/NurseShellFrame';

export default function NurseShellLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedShellGate allowedRoles={['nurse_caregiver']}>
      <NurseWorkspaceProvider>
        <NurseShellFrame>{children}</NurseShellFrame>
      </NurseWorkspaceProvider>
    </ProtectedShellGate>
  );
}
