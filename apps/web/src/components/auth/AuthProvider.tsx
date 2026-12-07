'use client';

import * as React from 'react';
import { useRouter } from '@/i18n/routing';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  resolveAuthenticatedUserContext,
  type ResolvedAuthContext,
} from '@/lib/supabase/auth-context';

export interface AuthStateValue {
  auth: ResolvedAuthContext | null;
  isLoading: boolean;
  isConfigured: boolean;
  error: string | null;
  refreshAuth: () => Promise<ResolvedAuthContext | null>;
  signOut: () => Promise<void>;
}

const AuthContext = React.createContext<AuthStateValue | null>(null);

export function useAuth(): AuthStateValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

export function AuthProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [auth, setAuth] = React.useState<ResolvedAuthContext | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(configured);
  const [error, setError] = React.useState<string | null>(null);

  const refreshAuth = React.useCallback(async (): Promise<ResolvedAuthContext | null> => {
    if (!configured) {
      setAuth(null);
      setIsLoading(false);
      return null;
    }

    setIsLoading(true);
    setError(null);
    try {
      const supabase = createBrowserSupabaseClient();
      const resolved = await resolveAuthenticatedUserContext(supabase);
      setAuth(resolved);
      return resolved;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to verify session.';
      setError(message);
      setAuth(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [configured]);

  React.useEffect(() => {
    if (!configured) return;

    let active = true;
    const supabase = createBrowserSupabaseClient();

    void refreshAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (!active) return;
      if (event === 'SIGNED_OUT') {
        setAuth(null);
        setError(null);
        setIsLoading(false);
        return;
      }
      if (
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'USER_UPDATED'
      ) {
        void refreshAuth();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [configured, refreshAuth]);

  const signOut = React.useCallback(async () => {
    if (configured) {
      const supabase = createBrowserSupabaseClient();
      await supabase.auth.signOut();
    }
    setAuth(null);
    setError(null);
    router.replace('/shells/auth');
  }, [configured, router]);

  const value = React.useMemo<AuthStateValue>(
    () => ({
      auth,
      isLoading,
      isConfigured: configured,
      error,
      refreshAuth,
      signOut,
    }),
    [auth, isLoading, configured, error, refreshAuth, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
