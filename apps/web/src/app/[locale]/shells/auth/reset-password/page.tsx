'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useRouter } from '@/i18n/routing';
import { Button, Card, CardContent, FormField, Input, LoadingState } from '@caredose/ui';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/appearance-controls';
import { useAuth } from '@/components/auth/AuthProvider';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getDashboardPathForRole } from '@/lib/supabase/auth-context';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';

const resetSchema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(8, 'Confirm your new password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ResetFormValues = z.infer<typeof resetSchema>;

export default function ResetPasswordPage() {
  const tCommon = useTranslations('common');
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const configured = isSupabaseConfigured();

  const [checkingSession, setCheckingSession] = useState(configured);
  const [hasRecoverySession, setHasRecoverySession] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!configured) {
      setCheckingSession(false);
      return;
    }

    const supabase = createBrowserSupabaseClient();
    let active = true;

    const verifySession = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (active) {
          setHasRecoverySession(Boolean(user));
        }
      } finally {
        if (active) setCheckingSession(false);
      }
    };

    void verifySession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session?.user)) {
        setHasRecoverySession(true);
        setCheckingSession(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [configured]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({ resolver: zodResolver(resetSchema) });

  const onSubmit = async (values: ResetFormValues) => {
    setErrorMessage(null);
    if (!configured) {
      setErrorMessage('Supabase authentication is not configured.');
      return;
    }

    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.updateUser({
        password: values.password,
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setSuccess(true);
      const resolved = await refreshAuth();
      setTimeout(() => {
        if (resolved?.authorized && resolved.role) {
          router.replace(getDashboardPathForRole(resolved.role));
        } else {
          router.replace('/shells/auth');
        }
      }, 1500);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update password.');
    }
  };

  if (checkingSession) {
    return (
      <div className="min-h-dvh bg-background flex items-center justify-center p-6">
        <LoadingState label="Verifying password reset session..." />
      </div>
    );
  }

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
        <div className="w-full max-w-sm space-y-6">
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-bold font-heading text-on-surface">Set new password</h1>
            <p className="text-sm text-on-surface-variant">
              Choose a strong password for your CareDose account.
            </p>
          </div>

          <Card variant="elevated">
            <CardContent className="pt-6 space-y-4">
              {!hasRecoverySession ? (
                <div className="space-y-4">
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-error/30 bg-error/10 p-3 text-xs text-error"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
                    <span>
                      Your password reset link is invalid or has expired. Please request a new one.
                    </span>
                  </div>
                  <Link
                    href="/shells/auth/forgot-password"
                    className="inline-flex w-full items-center justify-center min-h-[44px] px-4 rounded-md bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container transition-colors"
                  >
                    Request new reset link
                  </Link>
                </div>
              ) : success ? (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-md border border-primary/30 bg-primary/10 p-3 text-xs text-on-surface"
                >
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden />
                  <span>Password updated successfully. Redirecting to your workspace...</span>
                </div>
              ) : (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                  {errorMessage && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-md border border-error/30 bg-error/10 p-3 text-xs text-error"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  <FormField
                    label="New password"
                    id="reset-password"
                    error={errors.password?.message}
                  >
                    <div className="relative">
                      <Lock
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant"
                        aria-hidden
                      />
                      <Input
                        id="reset-password"
                        type={showPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="••••••••"
                        className="pl-10 pr-10"
                        invalid={Boolean(errors.password)}
                        {...register('password')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((p) => !p)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface min-h-[44px] min-w-[44px] flex items-center justify-center"
                        aria-label={showPw ? 'Hide password' : 'Show password'}
                      >
                        {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </FormField>

                  <FormField
                    label="Confirm new password"
                    id="reset-confirm-password"
                    error={errors.confirmPassword?.message}
                  >
                    <div className="relative">
                      <Lock
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant"
                        aria-hidden
                      />
                      <Input
                        id="reset-confirm-password"
                        type={showPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="••••••••"
                        className="pl-10"
                        invalid={Boolean(errors.confirmPassword)}
                        {...register('confirmPassword')}
                      />
                    </div>
                  </FormField>

                  <Button type="submit" variant="primary" fullWidth loading={isSubmitting}>
                    Update password
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
