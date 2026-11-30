import { unstable_setRequestLocale } from 'next-intl/server';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { SUPPORTED_LOCALES } from '@caredose/shared';
import { InformationalNotice } from '@caredose/ui';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle, LargePrintToggle } from '@/components/appearance-controls';

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}

function HomeContent() {
  const t = useTranslations('home');
  const tCommon = useTranslations('common');
  const tShells = useTranslations('shells');

  const shells = [
    {
      href: '/shells/auth',
      title: tShells('auth.title'),
      description: tShells('auth.subtitle'),
      icon: '🔐',
      color: 'bg-primary/5 border-primary/20',
    },
    {
      href: '/shells/family',
      title: tShells('patient.portalLabel'),
      description: tShells('patient.residentLine'),
      icon: '👨‍👩‍👧',
      color: 'bg-secondary-container/40 border-outline-variant',
    },
    {
      href: '/shells/nurse',
      title: tShells('nurse.portalLabel'),
      description: tShells('nurse.staffLine'),
      icon: '🩺',
      color: 'bg-surface-container border-outline-variant',
    },
    {
      href: '/shells/org',
      title: tShells('org.portalLabel'),
      description: tShells('org.subtitle'),
      icon: '🏥',
      color: 'bg-tertiary-container/40 border-outline-variant',
    },
    {
      href: '/shells/platform',
      title: tShells('platform.portalLabel'),
      description: tShells('platform.subtitle'),
      icon: '⚙️',
      color: 'bg-primary/5 border-primary/15',
    },
  ];

  return (
    <div className="min-h-dvh bg-background">
      <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800 px-4 py-2">
        <p className="text-center text-xs font-medium text-amber-800 dark:text-amber-200">
          {tCommon('phaseOneBanner')}
        </p>
      </div>

      <header className="sticky top-0 z-40 bg-surface border-b border-outline-variant">
        <div className="max-w-[1360px] mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-primary font-semibold text-lg font-heading">
              {tCommon('brandName')}
            </span>
            <span className="text-xs text-on-surface-variant bg-primary/10 px-2 py-0.5 rounded-full">
              {tCommon('fictionalSampleTag')}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <LocaleSwitcher />
            <ThemeToggle />
            <LargePrintToggle />
          </div>
        </div>
      </header>

      <main className="max-w-[1360px] mx-auto px-4 py-12 md:py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 bg-primary/10 text-primary rounded-full px-4 py-1.5 text-sm font-medium mb-6">
            <span aria-hidden>🌿</span>
            <span>{t('eyebrow')}</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold font-heading text-on-surface mb-4 leading-tight">
            {t('title')}
          </h1>
          <p className="text-lg text-on-surface-variant mb-8">{t('subtitle')}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/design-system"
              className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-md bg-primary text-on-primary font-semibold hover:bg-primary-container transition-colors"
            >
              {t('openDesignSystem')}
            </Link>
            <Link
              href="/shells/auth"
              className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-md border border-outline-variant text-on-surface hover:bg-surface-container transition-colors"
            >
              {t('openShell')}
            </Link>
          </div>
        </div>

        <div className="max-w-2xl mx-auto mb-12">
          <InformationalNotice title={tCommon('safetyTitle')} description={tCommon('safetyBody')} />
        </div>

        <div className="mb-6">
          <h2 className="text-2xl font-bold font-heading text-on-surface mb-2">
            {t('shellDirectoryTitle')}
          </h2>
          <p className="text-on-surface-variant">{t('shellDirectorySubtitle')}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shells.map((shell) => (
            <Link
              key={shell.href}
              href={shell.href}
              className={`group block p-6 rounded-xl border transition-all hover:shadow-sm ${shell.color}`}
            >
              <div className="text-3xl mb-3" aria-hidden>
                {shell.icon}
              </div>
              <h3 className="font-semibold font-heading text-on-surface mb-1 group-hover:text-primary transition-colors">
                {shell.title}
              </h3>
              <p className="text-sm text-on-surface-variant">{shell.description}</p>
              <div className="mt-4 text-xs font-medium text-primary">{t('openShell')} →</div>
            </Link>
          ))}
          <Link
            href="/design-system"
            className="group block p-6 rounded-xl border border-dashed border-outline/50 bg-surface-container/30 transition-all hover:border-primary/40"
          >
            <div className="text-3xl mb-3" aria-hidden>
              🎨
            </div>
            <h3 className="font-semibold font-heading text-on-surface mb-1 group-hover:text-primary transition-colors">
              {tCommon('backToDesignSystem')}
            </h3>
            <p className="text-sm text-on-surface-variant">{t('openDesignSystem')}</p>
            <div className="mt-4 text-xs font-medium text-primary">{t('openDesignSystem')} →</div>
          </Link>
        </div>
      </main>
    </div>
  );
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  unstable_setRequestLocale(locale);
  return <HomeContent />;
}
