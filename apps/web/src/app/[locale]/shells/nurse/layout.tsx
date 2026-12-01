'use client';

import type { ReactNode } from 'react';
import { NurseWorkspaceProvider } from '@/components/shared/useNurseWorkspace';
import { NurseShellFrame } from '@/components/shared/NurseShellFrame';

export default function NurseShellLayout({ children }: { children: ReactNode }) {
  return (
    <NurseWorkspaceProvider>
      <NurseShellFrame>{children}</NurseShellFrame>
    </NurseWorkspaceProvider>
  );
}
