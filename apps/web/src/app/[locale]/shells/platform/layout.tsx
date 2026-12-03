'use client';

import type { ReactNode } from 'react';
import { PlatformWorkspaceProvider } from '@/components/shared/usePlatformWorkspace';
import { PlatformShellFrame } from '@/components/shared/PlatformShellFrame';

export default function PlatformShellLayout({ children }: { children: ReactNode }) {
  return (
    <PlatformWorkspaceProvider>
      <PlatformShellFrame>{children}</PlatformShellFrame>
    </PlatformWorkspaceProvider>
  );
}
