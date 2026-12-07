'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { Card, CardContent, FormField, Input } from '@caredose/ui';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/appearance-controls';
import { ArrowLeft, Info, KeyRound } from 'lucide-react';

export default function ForgotPasswordPage() {
  const t = useTranslations('shells.auth.forgotPasswordPage');
  const tCommon = useTranslations('common');
  const [loginId, setLoginId] = useState('');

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
            <CardContent className="pt-6 space-y-4">
              <FormField label={t('loginIdLabel')} id="forgot-login-id">
                <div className="relative">
                  <KeyRound
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant"
                    aria-hidden
                  />
                  <Input
                    id="forgot-login-id"
                    type="text"
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value.toUpperCase())}
                    placeholder={t('loginIdPlaceholder')}
                    className="pl-10 uppercase"
                    spellCheck={false}
                  />
                </div>
              </FormField>

              <div className="flex items-start gap-2.5 rounded-md border border-primary/30 bg-primary/10 p-3 text-xs text-on-surface">
                <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden />
                <span>{t('adminResetNotice')}</span>
              </div>

              <Link
                href="/shells/auth"
                className="inline-flex w-full items-center justify-center gap-2 min-h-[44px] px-4 rounded-md border border-outline-variant text-sm font-medium text-on-surface hover:bg-surface-container transition-colors"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden />
                {t('backToSignIn')}
              </Link>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
