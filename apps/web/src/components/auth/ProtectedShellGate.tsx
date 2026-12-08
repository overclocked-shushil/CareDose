'use client';

import * as React from 'react';
import { type UserRole } from '@caredose/shared';
import { Button, ErrorState, LoadingState } from '@caredose/ui';
import { usePathname, useRouter } from '@/i18n/routing';
import { useAuth } from './AuthProvider';

export interface ProtectedShellGateProps {
  allowedRoles: readonly UserRole[];
  children: React.ReactNode;
}

export function ProtectedShellGate({
  allowedRoles,
  children,
}: ProtectedShellGateProps): React.ReactElement | null {
  const { auth, authState, isLoading, isConfigured, error, refreshAuth, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  React.useEffect(() => {
    if (isLoading) return;

    if (!isConfigured || !auth) {
      const nextParam = pathname ? `?next=${encodeURIComponent(pathname)}` : '';
      router.replace(`/shells/auth${nextParam}`);
      return;
    }

    if (authState === 'authenticated_password_change_required' || auth.mustChangePassword) {
      router.replace('/shells/auth');
      return;
    }

    if (!auth.authorized || !auth.role || !allowedRoles.includes(auth.role)) {
      router.replace('/unauthorized');
    }
  }, [allowedRoles, auth, authState, isConfigured, isLoading, pathname, router]);

  if (isLoading) {
    return (
      <div className="min-h-dvh bg-background flex items-center justify-center p-6">
        <LoadingState label="Verifying your CareDose session..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-dvh bg-background flex items-center justify-center p-6">
        <div className="max-w-md w-full space-y-4">
          <ErrorState
            title="Session verification failed"
            description={error}
            action={
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  void refreshAuth();
                }}
              >
                Retry
              </Button>
            }
          />
          <div className="flex justify-center">
            <Button variant="outline" onClick={() => void signOut()}>
              Return to sign in
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (
    !auth ||
    !auth.authorized ||
    !auth.role ||
    auth.mustChangePassword ||
    authState === 'authenticated_password_change_required' ||
    !allowedRoles.includes(auth.role)
  ) {
    return (
      <div className="min-h-dvh bg-background flex items-center justify-center p-6">
        <LoadingState label="Redirecting..." />
      </div>
    );
  }

  return <>{children}</>;
}
