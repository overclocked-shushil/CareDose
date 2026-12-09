'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Button, EmptyState, ErrorState, InformationalNotice, LoadingState } from '@caredose/ui';
import { useAuth } from '@/components/auth/AuthProvider';
import { usePathname } from '@/i18n/routing';
import { DesktopLayout } from '@/layouts/DesktopLayout';
import { TabletLayout } from '@/layouts/TabletLayout';
import { MobileLayout, type NavItem } from '@/layouts/MobileLayout';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { useFamilyWorkspace, type FamilySection } from '@/components/shared/useFamilyWorkspace';
import { Bell, FileText, Home, Pill } from 'lucide-react';

function resolveActiveSection(pathname: string): FamilySection {
  if (pathname.startsWith('/shells/family/history')) return 'history';
  if (pathname.startsWith('/shells/family/updates')) return 'updates';
  if (pathname.startsWith('/shells/family/notifications')) return 'alerts';
  return 'today';
}

export function FamilyShellFrame({ children }: { children: ReactNode }) {
  const t = useTranslations('shells.patient');
  const tCommon = useTranslations('common');
  const pathname = usePathname();
  const state = useFamilyWorkspace();
  const { auth } = useAuth();

  const workspaceName = auth?.organizationName ?? 'Organization Name';
  const familyMemberName = auth?.displayName ?? 'Patient Name';

  const activeSection = resolveActiveSection(pathname);

  const desktopNavItems: NavItem[] = [
    { id: 'today', label: 'Medication Schedule', icon: Pill, href: '/shells/family' },
    {
      id: 'history',
      label: 'Administration History',
      icon: FileText,
      href: '/shells/family/history',
    },
    { id: 'updates', label: 'Care Updates', icon: Home, href: '/shells/family/updates' },
    {
      id: 'alerts',
      label: 'Notifications',
      icon: Bell,
      href: '/shells/family/notifications',
      badgeCount: state.unreadNotificationCount,
    },
  ];

  const tabletNavItems: NavItem[] = [
    { id: 'today', label: 'Schedule', icon: Pill, href: '/shells/family' },
    { id: 'history', label: 'History', icon: FileText, href: '/shells/family/history' },
    { id: 'updates', label: 'Care Updates', icon: Home, href: '/shells/family/updates' },
    {
      id: 'alerts',
      label: 'Notifications',
      icon: Bell,
      href: '/shells/family/notifications',
      badgeCount: state.unreadNotificationCount,
    },
  ];

  const mobileNavItems: NavItem[] = [
    { id: 'today', label: 'Schedule', icon: Pill, href: '/shells/family' },
    { id: 'history', label: 'History', icon: FileText, href: '/shells/family/history' },
    { id: 'updates', label: 'Updates', icon: Home, href: '/shells/family/updates' },
    {
      id: 'alerts',
      label: 'Alerts',
      icon: Bell,
      href: '/shells/family/notifications',
      badgeCount: state.unreadNotificationCount,
    },
  ];

  const sharedBody = (
    <>
      <InformationalNotice title={tCommon('safetyTitle')} description={tCommon('safetyBody')} />
      {state.loading ? (
        <LoadingState label="Loading patient portal..." />
      ) : state.error ? (
        <ErrorState
          title="Unable to load patient portal"
          description={state.error}
          action={
            <Button variant="outline" size="compact" onClick={() => void state.refresh()}>
              Retry
            </Button>
          }
        />
      ) : !state.authorized ? (
        <EmptyState
          title="No active patient authorization"
          description="Your account is not currently linked to an active resident record or family consent."
        />
      ) : (
        children
      )}
    </>
  );

  return (
    <DeviceAdaptiveSwitch
      mobile={() => (
        <MobileLayout
          title={familyMemberName}
          subtitle={`${t('portalLabel')} · ${workspaceName}`}
          navItems={mobileNavItems}
          activeNavId={activeSection}
          navAriaLabel="Patient and family mobile navigation"
        >
          {sharedBody}
        </MobileLayout>
      )}
      tablet={() => (
        <TabletLayout
          brandName={tCommon('brandName')}
          workspaceName={workspaceName}
          roleLabel="Patient / Family"
          roleBadgeVariant="tertiary"
          title={familyMemberName}
          subtitle={t('portalLabel')}
          footerPrimary={familyMemberName}
          footerSecondary={workspaceName}
          navItems={tabletNavItems}
          activeNavId={activeSection}
          navAriaLabel="Patient and family tablet navigation"
        >
          {sharedBody}
        </TabletLayout>
      )}
      desktop={() => (
        <DesktopLayout
          brandName={tCommon('brandName')}
          workspaceName={workspaceName}
          roleLabel="Patient / Family"
          roleBadgeVariant="tertiary"
          title={familyMemberName}
          subtitle={t('portalLabel')}
          footerPrimary={familyMemberName}
          footerSecondary={workspaceName}
          navItems={desktopNavItems}
          activeNavId={activeSection}
          navAriaLabel="Patient and family desktop navigation"
        >
          {sharedBody}
        </DesktopLayout>
      )}
    />
  );
}
