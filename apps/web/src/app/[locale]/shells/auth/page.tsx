'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { isValidLoginId, normalizeLoginId } from '@caredose/shared';
import { Link, useRouter } from '@/i18n/routing';
import {
  Button,
  Card,
  CardContent,
  FormField,
  InformationalNotice,
  Input,
  LoadingState,
} from '@caredose/ui';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/appearance-controls';
import { useAuth } from '@/components/auth/AuthProvider';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import {
  getDashboardPathForRole,
  isRoleAllowedOnPath,
  isSafeRedirectPath,
} from '@/lib/supabase/auth-context';
import { AlertCircle, Eye, EyeOff, KeyRound, Lock } from 'lucide-react';

function mapQueryError(code: string | null): string | null {
  switch (code) {
    case 'session_expired':
      return 'Your session has expired. Please sign in again.';
    case 'session_error':
      return 'We could not verify your session. Please sign in again.';
    case 'auth_callback_failed':
      return 'The authentication link is invalid or has expired.';
    case 'not_configured':
      return 'Supabase authentication environment variables are not configured.';
    default:
      return null;
  }
}

interface LoginResponseBody {
  loginId: string;
  mustChangePassword?: boolean;
  session: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    expiresAt: number | null;
  };
}

function AuthShellContent() {
  const t = useTranslations('shells.auth');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const searchParams = useSearchParams();
  const { auth, authState, isLoading: authLoading, isConfigured, refreshAuth, signOut } = useAuth();

  const [showPw, setShowPw] = useState(false);
  const [mustChangePasswordToken, setMustChangePasswordToken] = useState<string | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    mapQueryError(searchParams.get('error')),
  );

  const nextParam = isSafeRedirectPath(searchParams.get('next'));

  useEffect(() => {
    const queryErr = mapQueryError(searchParams.get('error'));
    if (queryErr) {
      setErrorMessage(queryErr);
    }
  }, [searchParams]);

  const requiresPasswordChange =
    Boolean(mustChangePasswordToken) ||
    authState === 'authenticated_password_change_required' ||
    Boolean(auth?.authorized && auth?.mustChangePassword);

  useEffect(() => {
    if (authState !== 'authenticated_ready') return;
    if (mustChangePasswordToken) return;
    if (!auth?.authorized || !auth.role) return;
    const target =
      nextParam && isRoleAllowedOnPath(auth.role, nextParam)
        ? nextParam
        : getDashboardPathForRole(auth.role);
    router.replace(target);
  }, [auth, authState, mustChangePasswordToken, nextParam, router]);

  const authSchema = z.object({
    loginId: z
      .string()
      .trim()
      .refine((value) => isValidLoginId(value), {
        message: t('invalidLoginIdFormat'),
      }),
    password: z.string().min(1, t('invalidCredentials')),
  });

  type AuthFormValues = z.infer<typeof authSchema>;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AuthFormValues>({ resolver: zodResolver(authSchema) });

  const onSubmit = async (values: AuthFormValues) => {
    setErrorMessage(null);

    if (!isConfigured) {
      setErrorMessage(
        'Supabase authentication is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
      );
      return;
    }

    try {
      const apiBaseUrl = (
        process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001'
      ).replace(/\/+$/, '');

      const response = await fetch(`${apiBaseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          loginId: normalizeLoginId(values.loginId),
          password: values.password,
        }),
      });

      if (!response.ok) {
        if (response.status === 401) {
          setErrorMessage(t('invalidCredentials'));
        } else {
          const errBody = (await response.json().catch(() => null)) as { message?: string } | null;
          setErrorMessage(errBody?.message || t('signInFailed'));
        }
        return;
      }

      const payload = (await response.json()) as LoginResponseBody;
      const supabase = createBrowserSupabaseClient();
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: payload.session.accessToken,
        refresh_token: payload.session.refreshToken,
      });

      if (sessionError) {
        setErrorMessage(t('signInFailed'));
        return;
      }

      const resolved = await refreshAuth();
      if (!resolved) {
        setErrorMessage(t('signInFailed'));
        return;
      }

      if (!resolved.authorized || !resolved.role) {
        await supabase.auth.signOut();
        if (resolved.reason === 'inactive_profile') {
          setErrorMessage('Your user profile is deactivated. Contact your administrator.');
        } else if (resolved.reason === 'inactive_organization') {
          setErrorMessage('Your organization workspace is currently inactive.');
        } else {
          setErrorMessage(
            'Your account does not have an active CareDose role or organization assignment.',
          );
        }
        return;
      }

      if (payload.mustChangePassword) {
        setErrorMessage(null);
        setMustChangePasswordToken(payload.session.accessToken);
        return;
      }

      if (resolved.mustChangePassword) {
        setErrorMessage(null);
        setMustChangePasswordToken(payload.session.accessToken);
        return;
      }

      const target =
        nextParam && isRoleAllowedOnPath(resolved.role, nextParam)
          ? nextParam
          : getDashboardPathForRole(resolved.role);
      router.replace(target);
    } catch {
      setErrorMessage(t('signInFailed'));
    }
  };

  if (requiresPasswordChange) {
    const handleFirstLoginPasswordChange = async (e: React.FormEvent) => {
      e.preventDefault();
      setErrorMessage(null);
      if (newPasswordInput.length < 10) {
        setErrorMessage('New password must be at least 10 characters.');
        return;
      }
      if (newPasswordInput !== confirmPasswordInput) {
        setErrorMessage('Passwords do not match.');
        return;
      }
      setChangingPassword(true);
      try {
        const supabase = createBrowserSupabaseClient();
        let token = mustChangePasswordToken;
        if (!token) {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          token = session?.access_token ?? null;
        }
        if (!token) {
          throw new Error('Your session is not active. Please sign in again.');
        }

        const apiBaseUrl = (
          process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001'
        ).replace(/\/+$/, '');
        const res = await fetch(`${apiBaseUrl}/api/auth/change-password`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ newPassword: newPasswordInput }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { message?: string | string[] };
          const msg = Array.isArray(body.message) ? body.message.join(', ') : body.message;
          throw new Error(msg ?? 'Failed to update password.');
        }
        setMustChangePasswordToken(null);
        setNewPasswordInput('');
        setConfirmPasswordInput('');
        const resolved = await refreshAuth();
        if (resolved?.authorized && resolved.role && !resolved.mustChangePassword) {
          const target =
            nextParam && isRoleAllowedOnPath(resolved.role, nextParam)
              ? nextParam
              : getDashboardPathForRole(resolved.role);
          router.replace(target);
        }
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to update password.');
      } finally {
        setChangingPassword(false);
      }
    };

    return (
      <div className="min-h-dvh bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-sm" variant="elevated">
          <CardContent className="pt-6 space-y-4">
            <div className="space-y-1">
              <h1 className="text-xl font-bold font-heading text-on-surface">
                Change Temporary Password
              </h1>
              <p className="text-xs text-on-surface-variant">
                You must set a new password (at least 10 characters) before continuing.
              </p>
            </div>
            {errorMessage && (
              <div className="p-3 rounded-md bg-error-container text-on-error-container text-xs">
                {errorMessage}
              </div>
            )}
            <form onSubmit={handleFirstLoginPasswordChange} className="space-y-3">
              <FormField id="first-new-pw" label="New Password" required>
                <Input
                  id="first-new-pw"
                  type="password"
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  required
                />
              </FormField>
              <FormField id="first-confirm-pw" label="Confirm New Password" required>
                <Input
                  id="first-confirm-pw"
                  type="password"
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  required
                />
              </FormField>
              <Button type="submit" variant="primary" className="w-full" disabled={changingPassword}>
                {changingPassword ? 'Updating...' : 'Update Password & Continue'}
              </Button>
            </form>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={changingPassword}
              onClick={() => {
                setMustChangePasswordToken(null);
                setErrorMessage(null);
                void signOut();
              }}
            >
              Sign out
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (authLoading && auth?.authorized) {
    return (
      <div className="min-h-dvh bg-background flex items-center justify-center p-6">
        <LoadingState label={t('loadingWorkspace')} />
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
            <h1 className="text-2xl font-bold font-heading text-on-surface">{t('title')}</h1>
            <p className="text-sm text-on-surface-variant">{t('subtitle')}</p>
          </div>

          <Card variant="elevated">
            <CardContent className="pt-6">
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
                  label={t('loginIdLabel')}
                  id="auth-login-id"
                  error={errors.loginId?.message}
                  hint={t('loginIdHint')}
                >
                  <div className="relative">
                    <KeyRound
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant"
                      aria-hidden
                    />
                    <Input
                      id="auth-login-id"
                      type="text"
                      autoComplete="username"
                      autoCapitalize="characters"
                      spellCheck={false}
                      placeholder={t('loginIdPlaceholder')}
                      className="pl-10 uppercase"
                      invalid={Boolean(errors.loginId)}
                      {...register('loginId')}
                    />
                  </div>
                </FormField>

                <FormField
                  label={t('passwordLabel')}
                  id="auth-password"
                  error={errors.password?.message}
                >
                  <div className="relative">
                    <Lock
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant"
                      aria-hidden
                    />
                    <Input
                      id="auth-password"
                      type={showPw ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      className="pl-10 pr-10"
                      invalid={Boolean(errors.password)}
                      {...register('password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((p) => !p)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface min-h-[44px] min-w-[44px] flex items-center justify-center"
                      aria-label={showPw ? t('hidePassword') : t('showPassword')}
                    >
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </FormField>

                <div className="flex justify-end">
                  <Link
                    href="/shells/auth/forgot-password"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    {t('forgotPassword')}
                  </Link>
                </div>

                <Button type="submit" variant="primary" fullWidth loading={isSubmitting}>
                  {t('submit')}
                </Button>

                <p className="text-center text-xs text-on-surface-variant">
                  {t('authRoutingNote')}
                </p>
              </form>
            </CardContent>
          </Card>

          <InformationalNotice title={tCommon('safetyTitle')} description={tCommon('safetyBody')} />
        </div>
      </main>
    </div>
  );
}

export default function AuthShellPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-background flex items-center justify-center p-4">
          <LoadingState />
        </div>
      }
    >
      <AuthShellContent />
    </Suspense>
  );
}
