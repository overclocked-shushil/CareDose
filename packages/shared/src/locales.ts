export const SUPPORTED_LOCALES = ['en', 'hi', 'kn'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

export const DEFAULT_ORGANIZATION_TIMEZONE = 'Asia/Kolkata';

export interface LocaleOption {
  code: Locale;
  nativeLabel: string;
  englishLabel: string;
  bcp47: string;
}

export const LOCALE_OPTIONS: Record<Locale, LocaleOption> = {
  en: {
    code: 'en',
    nativeLabel: 'English',
    englishLabel: 'English',
    bcp47: 'en-IN',
  },
  hi: {
    code: 'hi',
    nativeLabel: 'हिन्दी',
    englishLabel: 'Hindi',
    bcp47: 'hi-IN',
  },
  kn: {
    code: 'kn',
    nativeLabel: 'ಕನ್ನಡ',
    englishLabel: 'Kannada',
    bcp47: 'kn-IN',
  },
};

export function isSupportedLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/**
 * Formats a date in an explicit organization timezone so server timezone never leaks into schedules.
 */
export function formatOrganizationDate(
  input: Date | string | number,
  locale: Locale,
  timeZone: string = DEFAULT_ORGANIZATION_TIMEZONE,
): string {
  const date = input instanceof Date ? input : new Date(input);
  const bcp47 = LOCALE_OPTIONS[locale].bcp47;
  return new Intl.DateTimeFormat(bcp47, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone,
  }).format(date);
}

/**
 * Formats a dose or audit timestamp in an explicit organization timezone with consistent 12-hour clarity.
 */
export function formatOrganizationTime(
  input: Date | string | number,
  locale: Locale,
  timeZone: string = DEFAULT_ORGANIZATION_TIMEZONE,
): string {
  const date = input instanceof Date ? input : new Date(input);
  const bcp47 = LOCALE_OPTIONS[locale].bcp47;
  return new Intl.DateTimeFormat(bcp47, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  }).format(date);
}

/**
 * Formats date and time together in the organization's configured timezone.
 */
export function formatOrganizationDateTime(
  input: Date | string | number,
  locale: Locale,
  timeZone: string = DEFAULT_ORGANIZATION_TIMEZONE,
): string {
  const date = input instanceof Date ? input : new Date(input);
  const bcp47 = LOCALE_OPTIONS[locale].bcp47;
  return new Intl.DateTimeFormat(bcp47, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  }).format(date);
}
