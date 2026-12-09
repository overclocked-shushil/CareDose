'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Badge, InformationalNotice } from '@caredose/ui';
import { useAuth } from '@/components/auth/AuthProvider';
import { usePathname } from '@/i18n/routing';
import { DesktopLayout } from '@/layouts/DesktopLayout';
import { TabletLayout } from '@/layouts/TabletLayout';
import { MobileLayout, type NavItem } from '@/layouts/MobileLayout';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { NurseConfirmDialog } from '@/components/shared/NurseConfirmDialog';
import { useNurseWorkspace, type NurseSection } from '@/components/shared/useNurseWorkspace';
import { Bell, FileText, Home, Users } from 'lucide-react';

function resolveActiveSection(pathname: string): NurseSection {
  if (pathname.startsWith('/shells/nurse/handover')) return 'handover';
  if (pathname.startsWith('/shells/nurse/residents')) return 'residents';
  if (pathname.startsWith('/shells/nurse/shift')) return 'shift';
  if (pathname.startsWith('/shells/nurse/alerts')) return 'alerts';
  return 'mar';
}

const SECTION_TITLES: Record<NurseSection, string | null> = {
  mar: null, // uses t('heading')
  handover: 'Shift Handover',
  residents: 'Residents',
  shift: 'Shift Overview',
  alerts: 'Alerts',
};

export function NurseShellFrame({ children }: { children: ReactNode }) {
  const t = useTranslations('shells.nurse');
  const tCommon = useTranslations('common');
  const pathname = usePathname();
  const state = useNurseWorkspace();
  const { auth } = useAuth();

  const workspaceName = auth?.organizationName ?? 'Organization Name';
  const caregiverName = auth?.displayName ?? 'Assigned Caregiver';

  const activeSection = resolveActiveSection(pathname);
  const pageTitle = SECTION_TITLES[activeSection] ?? t('heading');

  const desktopNavItems: NavItem[] = [
    { id: 'mar', label: 'MAR Schedule', icon: FileText, href: '/shells/nurse' },
    { id: 'handover', label: 'Handover', icon: FileText, href: '/shells/nurse/handover' },
    { id: 'residents', label: 'Residents', icon: Users, href: '/shells/nurse/residents' },
    { id: 'shift', label: 'Shift Overview', icon: Home, href: '/shells/nurse/shift' },
    {
      id: 'alerts',
      label: 'Alerts',
      icon: Bell,
      href: '/shells/nurse/alerts',
      badgeCount: state.overdueDoses.length,
    },
  ];

  const mobileNavItems: NavItem[] = [
    { id: 'mar', label: 'MAR', icon: FileText, href: '/shells/nurse' },
    { id: 'handover', label: 'Handover', icon: FileText, href: '/shells/nurse/handover' },
    { id: 'residents', label: 'Residents', icon: Users, href: '/shells/nurse/residents' },
    { id: 'shift', label: 'Shift', icon: Home, href: '/shells/nurse/shift' },
    {
      id: 'alerts',
      label: 'Alerts',
      icon: Bell,
      href: '/shells/nurse/alerts',
      badgeCount: state.overdueDoses.length,
    },
  ];

  const sharedBody = (
    <>
      <InformationalNotice title={tCommon('safetyTitle')} description={tCommon('safetyBody')} />
      {state.actionSuccess && (
        <div
          role="status"
          className="mb-4 flex items-center justify-between gap-2 rounded-md border border-success/30 bg-success/10 px-3 py-2 text-xs text-on-surface"
        >
          <span>{state.actionSuccess}</span>
          <button
            type="button"
            onClick={() => state.setActionSuccess(null)}
            className="text-on-surface-variant hover:text-on-surface"
          >
            Dismiss
          </button>
        </div>
      )}
      {children}
      <NurseConfirmDialog
        pendingDose={state.pendingDose}
        activeShift={state.activeShift}
        submitting={state.submitting}
        serverError={state.actionError}
        onConfirm={state.handleConfirm}
        onClose={state.handleCloseConfirm}
      />
    </>
  );

  return (
    <DeviceAdaptiveSwitch
      mobile={() => (
        <MobileLayout
          title={pageTitle}
          subtitle={`${caregiverName} · ${workspaceName}`}
          navItems={mobileNavItems}
          activeNavId={activeSection}
          navAriaLabel="Nurse mobile navigation"
          headerBadge={
            state.overdueDoses.length > 0 ? (
              <span className="bg-error text-on-error text-xs font-bold px-2 py-0.5 rounded-full">
                {state.overdueDoses.length} overdue
              </span>
            ) : undefined
          }
        >
          {sharedBody}
        </MobileLayout>
      )}
      tablet={() => (
        <TabletLayout
          brandName={tCommon('brandName')}
          workspaceName={workspaceName}
          roleLabel="Nurse / Caregiver"
          roleBadgeVariant="primary"
          title={pageTitle}
          subtitle={`${caregiverName} · Current Shift`}
          footerPrimary={caregiverName}
          footerSecondary={workspaceName}
          navItems={desktopNavItems}
          activeNavId={activeSection}
          navAriaLabel="Nurse tablet navigation"
        >
          {sharedBody}
        </TabletLayout>
      )}
      desktop={() => (
        <DesktopLayout
          brandName={tCommon('brandName')}
          workspaceName={workspaceName}
          roleLabel="Nurse / Caregiver"
          roleBadgeVariant="primary"
          title={pageTitle}
          subtitle={`${caregiverName} · ${workspaceName} · Current Shift`}
          footerPrimary={caregiverName}
          footerSecondary={workspaceName}
          navItems={desktopNavItems}
          activeNavId={activeSection}
          navAriaLabel="Nurse desktop navigation"
          headerActions={
            state.overdueDoses.length > 0 ? (
              <Badge variant="error">{state.overdueDoses.length} overdue</Badge>
            ) : undefined
          }
        >
          {sharedBody}
        </DesktopLayout>
      )}
    />
  );
}
