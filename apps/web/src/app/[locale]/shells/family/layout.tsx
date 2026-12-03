'use client';

import type { ReactNode } from 'react';
import { FamilyWorkspaceProvider } from '@/components/shared/useFamilyWorkspace';
import { FamilyShellFrame } from '@/components/shared/FamilyShellFrame';

export default function FamilyShellLayout({ children }: { children: ReactNode }) {
  return (
    <FamilyWorkspaceProvider>
      <FamilyShellFrame>{children}</FamilyShellFrame>
    </FamilyWorkspaceProvider>
  );
}
