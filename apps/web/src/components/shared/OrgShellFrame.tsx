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
import { useOrgWorkspace, type OrgSection } from '@/components/shared/useOrgWorkspace';
import { Bell, Home, Package, Users } from 'lucide-react';

function resolveActiveSection(pathname: string): OrgSection {
  if (pathname.startsWith('/shells/org/staff')) return 'staff';
  if (pathname.startsWith('/shells/org/inventory')) return 'inventory';
  if (pathname.startsWith('/shells/org/alerts')) return 'alerts';
  return 'overview';
}

export function OrgShellFrame({ children }: { children: ReactNode }) {
  const t = useTranslations('shells.org');
  const tCommon = useTranslations('common');
  const pathname = usePathname();
  const state = useOrgWorkspace();
  const { auth } = useAuth();

  const orgName = auth?.organizationName ?? t('orgName');
  const adminName = auth?.displayName ?? t('adminName');

  const activeSection = resolveActiveSection(pathname);

  const desktopNavItems: NavItem[] = [
    { id: 'overview', label: 'Dashboard', icon: Home, href: '/shells/org' },
    { id: 'staff', label: 'Staff & Shifts', icon: Users, href: '/shells/org/staff' },
    { id: 'inventory', label: 'Inventory', icon: Package, href: '/shells/org/inventory' },
    {
      id: 'alerts',
      label: 'Alerts',
      icon: Bell,
      href: '/shells/org/alerts',
      badgeCount: state.orgAlerts.length,
    },
  ];

  const tabletNavItems: NavItem[] = [
    { id: 'overview', label: 'Facility Overview', icon: Home, href: '/shells/org' },
    { id: 'staff', label: 'Staff & Shifts', icon: Users, href: '/shells/org/staff' },
    { id: 'inventory', label: 'Inventory', icon: Package, href: '/shells/org/inventory' },
    {
      id: 'alerts',
      label: 'Alerts',
      icon: Bell,
      href: '/shells/org/alerts',
      badgeCount: state.orgAlerts.length,
    },
  ];

  const mobileNavItems: NavItem[] = [
    { id: 'overview', label: 'Facility', icon: Home, href: '/shells/org' },
    { id: 'staff', label: 'Shifts', icon: Users, href: '/shells/org/staff' },
    { id: 'inventory', label: 'Inventory', icon: Package, href: '/shells/org/inventory' },
    {
      id: 'alerts',
      label: 'Alerts',
      icon: Bell,
      href: '/shells/org/alerts',
      badgeCount: state.orgAlerts.length,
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
          title={orgName}
          subtitle={`${t('adminRole')} · ${t('heading')}`}
          navItems={mobileNavItems}
          activeNavId={activeSection}
          navAriaLabel="Organization admin mobile navigation"
        >
          {sharedBody}
        </MobileLayout>
      )}
      tablet={() => (
        <TabletLayout
          brandName={tCommon('brandName')}
          workspaceName={orgName}
          roleLabel={t('adminRole')}
          roleBadgeVariant="primary"
          title={t('heading')}
          subtitle={t('subtitle')}
          footerPrimary={adminName}
          footerSecondary={orgName}
          navItems={tabletNavItems}
          activeNavId={activeSection}
          navAriaLabel="Organization admin tablet navigation"
        >
          {sharedBody}
        </TabletLayout>
      )}
      desktop={() => (
        <DesktopLayout
          brandName={tCommon('brandName')}
          workspaceName={orgName}
          roleLabel={t('adminRole')}
          roleBadgeVariant="primary"
          title={t('heading')}
          subtitle={t('subtitle')}
          footerPrimary={adminName}
          footerSecondary={orgName}
          navItems={desktopNavItems}
          activeNavId={activeSection}
          navAriaLabel="Organization admin desktop navigation"
        >
          {sharedBody}
        </DesktopLayout>
      )}
    />
  );
}
