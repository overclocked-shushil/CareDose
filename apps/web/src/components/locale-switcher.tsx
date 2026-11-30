'use client';

import * as React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Languages } from 'lucide-react';
import { LOCALE_OPTIONS, SUPPORTED_LOCALES, type Locale } from '@caredose/shared';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@caredose/ui';
import { usePathname, useRouter } from '@/i18n/routing';

export function LocaleSwitcher({ className }: { className?: string }): React.ReactElement {
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations('common');

  const handleChange = (nextLocale: string) => {
    router.replace(pathname, { locale: nextLocale as Locale });
  };

  return (
    <div className={className}>
      <Select value={locale} onValueChange={handleChange}>
        <SelectTrigger
          aria-label={t('switchLanguage')}
          data-testid="locale-switcher"
          className="min-h-[48px] w-auto min-w-[148px] rounded-full bg-surface-container-low px-gutter-md"
        >
          <span className="inline-flex items-center gap-gutter-xs">
            <Languages className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            <SelectValue />
          </span>
        </SelectTrigger>
        <SelectContent>
          {SUPPORTED_LOCALES.map((code) => (
            <SelectItem key={code} value={code} data-testid={`locale-option-${code}`}>
              {LOCALE_OPTIONS[code].nativeLabel} ({LOCALE_OPTIONS[code].englishLabel})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
