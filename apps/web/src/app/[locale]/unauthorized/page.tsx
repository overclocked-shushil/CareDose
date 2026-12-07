'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { Button, Card, CardContent } from '@caredose/ui';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/appearance-controls';
import { useAuth } from '@/components/auth/AuthProvider';
import { getDashboardPathForRole } from '@/lib/supabase/auth-context';
import { ShieldAlert } from 'lucide-react';

export default function UnauthorizedPage() {
  const tCommon = useTranslations('common');
  const { auth, signOut } = useAuth();

  const workspaceHref =
    auth?.authorized && auth.role ? getDashboardPathForRole(auth.role) : null;

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <header className="px-4 h-16 flex items-center justify-between border-b border-outline-variant bg-surface">
        <Link href="/" className="text-primary font-semibold font-heading text-lg">
          {tCommon('brandName')}
        </Link>
        <div className="flex items-center gap-2">
          <LocaleSwitcher />
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <Card variant="elevated">
            <CardContent className="p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-error/10 text-error flex items-center justify-center mx-auto">
                <ShieldAlert className="w-6 h-6" aria-hidden />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-xl font-bold font-heading text-on-surface">
                  Access not authorized
                </h1>
                <p className="text-sm text-on-surface-variant">
                  {auth?.authorized
                    ? 'Your CareDose role does not have permission to view this workspace.'
                    : 'Your account does not currently have an active CareDose role or organization membership.'}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                {workspaceHref ? (
                  <Link
                    href={workspaceHref}
                    className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-md bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container transition-colors"
                  >
                    Go to my workspace
                  </Link>
                ) : (
                  <Link
                    href="/shells/auth"
                    className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-md bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container transition-colors"
                  >
                    Return to sign in
                  </Link>
                )}
                <Button variant="outline" onClick={() => void signOut()}>
                  Sign out
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
