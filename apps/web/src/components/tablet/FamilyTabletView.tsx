'use client';

import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle, InformationalNotice } from '@caredose/ui';
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import { TabletLayout } from '@/layouts/TabletLayout';
import type { NavItem } from '@/layouts/MobileLayout';
import type { useFamilyWorkspace } from '@/components/shared/useFamilyWorkspace';
import { Bell, FileText, Home, Pill } from 'lucide-react';

export function FamilyTabletView({ state }: { state: ReturnType<typeof useFamilyWorkspace> }) {
  const t = useTranslations('shells.patient');
  const tCommon = useTranslations('common');

  const navItems: NavItem[] = [
    { id: 'today', label: 'Schedule', icon: Pill },
    { id: 'history', label: 'History', icon: FileText },
    { id: 'updates', label: 'Care Updates', icon: Home },
    { id: 'alerts', label: 'Notifications', icon: Bell, badgeCount: state.notifications.length },
  ];

  return (
    <TabletLayout
      brandName={tCommon('brandName')}
      workspaceName="Organization Name"
      roleLabel="Patient / Family"
      roleBadgeVariant="tertiary"
      title="Patient Name"
      subtitle="Room / Bed · Read-only Summary"
      footerPrimary="Patient Name"
      footerSecondary={t('portalLabel')}
      navItems={navItems}
      activeNavId={state.activeSection}
      onNavChange={(id) => state.setActiveSection(id as typeof state.activeSection)}
      navAriaLabel="Patient and family tablet navigation"
    >
      <InformationalNotice title={tCommon('safetyTitle')} description={tCommon('safetyBody')} />

      <div className="grid grid-cols-2 gap-4">
        <Card variant="featured">
          <CardContent className="pt-4 space-y-2">
            <p className="font-semibold font-heading text-on-primary-container">Patient Name</p>
            <p className="text-xs text-on-primary-container/80">
              Room / Bed · Prescribing Clinician
            </p>
            <div className="pt-2 border-t border-on-primary-container/20 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-lg font-bold font-heading text-on-primary-container">
                  {state.medications.length}
                </p>
                <p className="text-xs text-on-primary-container/80">Scheduled</p>
              </div>
              <div>
                <p className="text-lg font-bold font-heading text-on-primary-container">
                  {state.doneCount}
                </p>
                <p className="text-xs text-on-primary-container/80">Recorded</p>
              </div>
              <div>
                <p className="text-lg font-bold font-heading text-on-primary-container">
                  {state.upcomingCount}
                </p>
                <p className="text-xs text-on-primary-container/80">Upcoming</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card variant="tonal">
          <CardHeader>
            <CardTitle className="text-base">Care Updates & Alerts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {state.updates.map((u) => (
              <div key={u.id} className="text-xs">
                <p className="font-semibold text-on-surface">{u.title}</p>
                <p className="text-on-surface-variant">{u.detail}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="text-base">Today&apos;s Medication Schedule</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {state.medications.map((med) => (
              <div
                key={med.id}
                className="flex items-center justify-between gap-2 py-2 border-b border-outline-variant/60 last:border-b-0"
              >
                <div>
                  <p className="text-sm font-medium text-on-surface">{med.name}</p>
                  <p className="text-xs text-on-surface-variant font-mono">
                    {med.dose} · {med.time}
                  </p>
                </div>
                <LocalizedStatusBadge status={med.status} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card variant="tonal">
          <CardHeader>
            <CardTitle className="text-base">Recorded Vitals (Staff Log)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {state.vitals.map((v) => (
              <div
                key={v.label}
                className="flex items-center justify-between py-2 border-b border-outline-variant/60 last:border-b-0"
              >
                <div>
                  <p className="text-sm font-medium text-on-surface">{v.label}</p>
                  <p className="text-xs text-on-surface-variant">{v.note}</p>
                </div>
                <span className="font-mono font-bold text-on-surface">{v.value}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </TabletLayout>
  );
}
