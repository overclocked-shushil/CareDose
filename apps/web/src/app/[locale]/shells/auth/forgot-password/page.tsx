'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from '@/i18n/routing';
import { Button, Card, CardContent, FormField, Input } from '@caredose/ui';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/appearance-controls';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { AlertCircle, ArrowLeft, CheckCircle2, Mail } from 'lucide-react';

const forgotSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

type ForgotFormValues = z.infer<typeof forgotSchema>;

export default function ForgotPasswordPage() {
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotFormValues>({ resolver: zodResolver(forgotSchema) });

  const onSubmit = async (values: ForgotFormValues) => {
    setErrorMessage(null);
    if (!isSupabaseConfigured()) {
      setErrorMessage(
        'Supabase authentication is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
      );
      return;
    }

    try {
      const supabase = createBrowserSupabaseClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/${locale}/shells/auth/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
        redirectTo,
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setSubmittedEmail(values.email);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to send password reset email.',
      );
    }
  };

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
            <h1 className="text-2xl font-bold font-heading text-on-surface">Reset your password</h1>
            <p className="text-sm text-on-surface-variant">
              Enter your registered email address and we will send a password reset link.
            </p>
          </div>

          <Card variant="elevated">
            <CardContent className="pt-6 space-y-4">
              {submittedEmail ? (
                <div className="space-y-4" role="status">
                  <div className="flex items-start gap-2.5 rounded-md border border-primary/30 bg-primary/10 p-3 text-xs text-on-surface">
                    <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden />
                    <span>
                      If an account exists for <strong>{submittedEmail}</strong>, a password reset
                      link has been sent. Check your inbox and spam folder.
                    </span>
                  </div>
                  <Link
                    href="/shells/auth"
                    className="inline-flex w-full items-center justify-center gap-2 min-h-[44px] px-4 rounded-md border border-outline-variant text-sm font-medium text-on-surface hover:bg-surface-container transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden />
                    Back to sign in
                  </Link>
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
                    label="Email address"
                    id="forgot-email"
                    error={errors.email?.message}
                  >
                    <div className="relative">
                      <Mail
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant"
                        aria-hidden
                      />
                      <Input
                        id="forgot-email"
                        type="email"
                        autoComplete="email"
                        placeholder="name@organization.org"
                        className="pl-10"
                        invalid={Boolean(errors.email)}
                        {...register('email')}
                      />
                    </div>
                  </FormField>

                  <Button type="submit" variant="primary" fullWidth loading={isSubmitting}>
                    Send reset link
                  </Button>

                  <div className="text-center">
                    <Link
                      href="/shells/auth"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" aria-hidden />
                      Back to sign in
                    </Link>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
