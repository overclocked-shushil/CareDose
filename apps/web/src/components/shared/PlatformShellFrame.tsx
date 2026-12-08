'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { InformationalNotice } from '@caredose/ui';
import { useAuth } from '@/components/auth/AuthProvider';
import { usePathname } from '@/i18n/routing';
import { DesktopLayout } from '@/layouts/DesktopLayout';
import { TabletLayout } from '@/layouts/TabletLayout';
import { MobileLayout, type NavItem } from '@/layouts/MobileLayout';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import type { PlatformSection } from '@/components/shared/usePlatformWorkspace';
import { Building2, Globe, Settings, ShieldCheck, UserCog } from 'lucide-react';

function resolveActiveSection(pathname: string): PlatformSection {
  if (pathname.startsWith('/shells/platform/admins')) return 'admins';
  if (pathname.startsWith('/shells/platform/monitoring')) return 'monitoring';
  if (pathname.startsWith('/shells/platform/audit')) return 'audit';
  if (pathname.startsWith('/shells/platform/config')) return 'config';
  return 'tenants';
}

export function PlatformShellFrame({ children }: { children: ReactNode }) {
  const t = useTranslations('shells.platform');
  const tCommon = useTranslations('common');
  const pathname = usePathname();
  const { auth } = useAuth();

  const adminName = auth?.displayName ?? t('adminName');

  const activeSection = resolveActiveSection(pathname);

  const desktopNavItems: NavItem[] = [
    {
      id: 'tenants',
      label: t('nav.organizations'),
      icon: Building2,
      href: '/shells/platform',
    },
    {
      id: 'admins',
      label: t('nav.orgAdmins'),
      icon: UserCog,
      href: '/shells/platform/admins',
    },
    {
      id: 'monitoring',
      label: t('nav.monitoring'),
      icon: Globe,
      href: '/shells/platform/monitoring',
    },
    {
      id: 'audit',
      label: t('nav.audit'),
      icon: ShieldCheck,
      href: '/shells/platform/audit',
    },
    {
      id: 'config',
      label: t('nav.config'),
      icon: Settings,
      href: '/shells/platform/config',
    },
  ];

  const mobileNavItems: NavItem[] = [
    {
      id: 'tenants',
      label: t('nav.organizations'),
      icon: Building2,
      href: '/shells/platform',
    },
    {
      id: 'admins',
      label: t('nav.orgAdminsShort'),
      icon: UserCog,
      href: '/shells/platform/admins',
    },
    {
      id: 'monitoring',
      label: t('nav.monitoringShort'),
      icon: Globe,
      href: '/shells/platform/monitoring',
    },
    {
      id: 'audit',
      label: t('nav.auditShort'),
      icon: ShieldCheck,
      href: '/shells/platform/audit',
    },
    {
      id: 'config',
      label: t('nav.configShort'),
      icon: Settings,
      href: '/shells/platform/config',
    },
  ];

  const sharedBody = (
    <>
      <InformationalNotice title={tCommon('safetyTitle')} description={tCommon('safetyBody')} />
      {children}
    </>
  );

  return (
    <DeviceAdaptiveSwitch
      mobile={() => (
        <MobileLayout
          title={t('heading')}
          subtitle={`${t('adminRole')} · ${t('orgName')}`}
          navItems={mobileNavItems}
          activeNavId={activeSection}
          navAriaLabel="Super admin mobile navigation"
        >
          {sharedBody}
        </MobileLayout>
      )}
      tablet={() => (
        <TabletLayout
          brandName={tCommon('brandName')}
          workspaceName={t('orgName')}
          roleLabel={t('adminRole')}
          roleBadgeVariant="error"
          title={t('heading')}
          subtitle={t('subtitle')}
          footerPrimary={adminName}
          footerSecondary={t('orgName')}
          navItems={desktopNavItems}
          activeNavId={activeSection}
          navAriaLabel="Super admin tablet navigation"
        >
          {sharedBody}
        </TabletLayout>
      )}
      desktop={() => (
        <DesktopLayout
          brandName={tCommon('brandName')}
          workspaceName={t('orgName')}
          roleLabel={t('adminRole')}
          roleBadgeVariant="error"
          title={t('heading')}
          subtitle={t('subtitle')}
          footerPrimary={adminName}
          footerSecondary={t('orgName')}
          navItems={desktopNavItems}
          activeNavId={activeSection}
          navAriaLabel="Super admin desktop navigation"
        >
          {sharedBody}
        </DesktopLayout>
      )}
    />
  );
}
