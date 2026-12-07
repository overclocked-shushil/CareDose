'use client';

import type { ReactNode } from 'react';
import { ProtectedShellGate } from '@/components/auth/ProtectedShellGate';
import { PlatformWorkspaceProvider } from '@/components/shared/usePlatformWorkspace';
import { PlatformShellFrame } from '@/components/shared/PlatformShellFrame';

export default function PlatformShellLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedShellGate allowedRoles={['super_admin']}>
      <PlatformWorkspaceProvider>
        <PlatformShellFrame>{children}</PlatformShellFrame>
      </PlatformWorkspaceProvider>
    </ProtectedShellGate>
  );
}
