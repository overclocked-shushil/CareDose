'use client';

import type { ReactNode } from 'react';
import { ProtectedShellGate } from '@/components/auth/ProtectedShellGate';
import { FamilyWorkspaceProvider } from '@/components/shared/useFamilyWorkspace';
import { FamilyShellFrame } from '@/components/shared/FamilyShellFrame';

export default function FamilyShellLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedShellGate allowedRoles={['patient_family']}>
      <FamilyWorkspaceProvider>
        <FamilyShellFrame>{children}</FamilyShellFrame>
      </FamilyWorkspaceProvider>
    </ProtectedShellGate>
  );
}
