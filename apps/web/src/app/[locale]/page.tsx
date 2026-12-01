import { unstable_setRequestLocale } from 'next-intl/server';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { SUPPORTED_LOCALES } from '@caredose/shared';
import { Card, CardContent, InformationalNotice } from '@caredose/ui';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle, LargePrintToggle } from '@/components/appearance-controls';
import { ArrowRight, Building2, ShieldCheck, Stethoscope, Users } from 'lucide-react';

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}

function HomeContent() {
  const t = useTranslations('home');
  const tCommon = useTranslations('common');

  const roleCategories = [
    {
      key: 'patient',
      href: '/shells/family',
      title: t('roles.patient.title'),
      description: t('roles.patient.description'),
      icon: Users,
    },
    {
      key: 'nurse',
      href: '/shells/nurse',
      title: t('roles.nurse.title'),
      description: t('roles.nurse.description'),
      icon: Stethoscope,
    },
    {
      key: 'orgAdmin',
      href: '/shells/org',
      title: t('roles.orgAdmin.title'),
      description: t('roles.orgAdmin.description'),
      icon: Building2,
    },
    {
      key: 'superAdmin',
      href: '/shells/platform',
      title: t('roles.superAdmin.title'),
      description: t('roles.superAdmin.description'),
      icon: ShieldCheck,
    },
  ] as const;

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <header className="sticky top-0 z-40 bg-surface border-b border-outline-variant">
        <div className="max-w-[1360px] mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span
              className="w-8 h-8 rounded-md bg-primary text-on-primary flex items-center justify-center font-heading font-bold text-sm"
              aria-hidden
            >
              CD
            </span>
            <span className="text-primary font-semibold text-lg font-heading">
              {tCommon('brandName')}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <LocaleSwitcher />
            <ThemeToggle />
            <LargePrintToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 py-12 md:py-16 space-y-12">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold font-heading text-on-surface leading-tight">
              {t('title')}
            </h1>
            <p className="text-base sm:text-lg text-on-surface-variant max-w-2xl">
              {t('subtitle')}
            </p>
            <InformationalNotice
              title={tCommon('safetyTitle')}
              description={tCommon('safetyBody')}
            />
          </div>

          <div className="lg:col-span-5">
            <Card variant="elevated">
              <CardContent className="p-6 sm:p-8 space-y-5">
                <div className="space-y-2">
                  <h2 className="text-2xl font-bold font-heading text-on-surface">
                    {t('signInHeading')}
                  </h2>
                  <p className="text-sm text-on-surface-variant">{t('signInDescription')}</p>
                </div>
                <Link
                  href="/shells/auth"
                  className="inline-flex w-full items-center justify-center gap-2 min-h-[48px] px-6 rounded-md bg-primary text-on-primary font-semibold hover:bg-primary-container transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <span>{t('signInAction')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden />
                </Link>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold font-heading text-on-surface">{t('rolesHeading')}</h2>
            <p className="text-sm text-on-surface-variant">{t('rolesDescription')}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {roleCategories.map((role) => {
              const Icon = role.icon;
              return (
                <Link
                  key={role.key}
                  href={role.href}
                  className="group block h-full rounded-lg cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Card
                    variant="tonal"
                    className="h-full transition-colors group-hover:border-outline group-hover:bg-surface-container"
                  >
                    <CardContent className="p-5 space-y-3">
                      <div className="w-10 h-10 rounded-md bg-primary/10 text-primary flex items-center justify-center">
                        <Icon className="w-5 h-5" aria-hidden />
                      </div>
                      <h3 className="font-semibold font-heading text-on-surface group-hover:text-primary transition-colors">
                        {role.title}
                      </h3>
                      <p className="text-sm text-on-surface-variant">{role.description}</p>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  unstable_setRequestLocale(locale);
  return <HomeContent />;
}
