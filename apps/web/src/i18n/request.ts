import { getRequestConfig } from 'next-intl/server';
import { isSupportedLocale, type Locale } from '@caredose/shared';
import { routing } from './routing';

const messageLoaders = {
  en: () => import('../../messages/en.json'),
  hi: () => import('../../messages/hi.json'),
  kn: () => import('../../messages/kn.json'),
} as const satisfies Record<Locale, () => Promise<{ default: Record<string, unknown> }>>;

async function loadMessages(locale: Locale) {
  const loader = messageLoaders[locale];
  if (!loader) {
    throw new Error(`Unsupported locale: ${locale}`);
  }
  return (await loader()).default;
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale: Locale =
    requested && isSupportedLocale(requested) ? requested : routing.defaultLocale;

  return {
    locale,
    messages: await loadMessages(locale),
  };
});
