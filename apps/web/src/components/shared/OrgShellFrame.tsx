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
import { Bell, CalendarClock, Home, Package, Pill, Stethoscope, UserRound, Users } from 'lucide-react';

function resolveActiveSection(pathname: string): OrgSection {
  if (pathname.startsWith('/shells/org/patients')) return 'patients';
  if (pathname.startsWith('/shells/org/nurses')) return 'nurses';
  if (pathname.startsWith('/shells/org/medications')) return 'medications';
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
    { id: 'overview', label: t('dashboardNav'), icon: Home, href: '/shells/org' },
    {
      id: 'patients',
      label: t('patientsNav'),
      icon: UserRound,
      href: '/shells/org/patients',
      section: t('peopleManagementSection'),
    },
    {
      id: 'nurses',
      label: t('nursesNav'),
      icon: Stethoscope,
      href: '/shells/org/nurses',
      section: t('peopleManagementSection'),
    },
    {
      id: 'medications',
      label: t('medicationsNav'),
      icon: Pill,
      href: '/shells/org/medications',
      section: t('operationsSection'),
    },
    {
      id: 'staff',
      label: t('staffShiftsNav'),
      icon: CalendarClock,
      href: '/shells/org/staff',
      section: t('operationsSection'),
    },
    {
      id: 'inventory',
      label: t('inventoryNav'),
      icon: Package,
      href: '/shells/org/inventory',
      section: t('operationsSection'),
    },
    {
      id: 'alerts',
      label: t('alertsNav'),
      icon: Bell,
      href: '/shells/org/alerts',
      badgeCount: state.orgAlerts.length,
      section: t('operationsSection'),
    },
  ];

  const tabletNavItems: NavItem[] = [
    { id: 'overview', label: t('dashboardNav'), icon: Home, href: '/shells/org' },
    { id: 'patients', label: t('patientsNav'), icon: UserRound, href: '/shells/org/patients' },
    { id: 'nurses', label: t('nursesNav'), icon: Stethoscope, href: '/shells/org/nurses' },
    { id: 'medications', label: t('medicationsNav'), icon: Pill, href: '/shells/org/medications' },
    { id: 'staff', label: t('staffShiftsNav'), icon: Users, href: '/shells/org/staff' },
    { id: 'inventory', label: t('inventoryNav'), icon: Package, href: '/shells/org/inventory' },
    {
      id: 'alerts',
      label: t('alertsNav'),
      icon: Bell,
      href: '/shells/org/alerts',
      badgeCount: state.orgAlerts.length,
    },
  ];

  const mobileNavItems: NavItem[] = [
    { id: 'overview', label: t('dashboardNav'), icon: Home, href: '/shells/org' },
    { id: 'patients', label: t('patientsShortNav'), icon: UserRound, href: '/shells/org/patients' },
    { id: 'nurses', label: t('nursesShortNav'), icon: Stethoscope, href: '/shells/org/nurses' },
    { id: 'medications', label: t('medicationsShortNav'), icon: Pill, href: '/shells/org/medications' },
    { id: 'staff', label: t('shiftsShortNav'), icon: Users, href: '/shells/org/staff' },
    {
      id: 'alerts',
      label: t('alertsNav'),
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
          subtitle={auth?.organizationName ? orgName : t('subtitle')}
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
          subtitle={auth?.organizationName ? orgName : t('subtitle')}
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
