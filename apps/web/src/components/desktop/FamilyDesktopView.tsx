'use client';

<<<<<<< HEAD
import { Card, CardContent, CardHeader, CardTitle, StatusBadge } from '@caredose/ui';
import { Link } from '@/i18n/routing';
import type { FamilyWorkspaceState } from '@/components/shared/useFamilyWorkspace';
=======
import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle, InformationalNotice } from '@caredose/ui';
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import { DesktopLayout } from '@/layouts/DesktopLayout';
import type { NavItem } from '@/layouts/MobileLayout';
import type { useFamilyWorkspace } from '@/components/shared/useFamilyWorkspace';
import { Bell, FileText, Home, Pill } from 'lucide-react';

export function FamilyDesktopView({ state }: { state: ReturnType<typeof useFamilyWorkspace> }) {
  const t = useTranslations('shells.patient');
  const tCommon = useTranslations('common');

  const navItems: NavItem[] = [
    { id: 'today', label: 'Medication Schedule', icon: Pill },
    { id: 'history', label: 'Administration History', icon: FileText },
    { id: 'updates', label: 'Care Updates', icon: Home },
    { id: 'alerts', label: 'Notifications', icon: Bell, badgeCount: state.notifications.length },
  ];
>>>>>>> 77f0388297a962ad767181a2f26d5ed23b3b12e3

export function FamilyDesktopView({ state }: { state: FamilyWorkspaceState }) {
  return (
    <div className="grid grid-cols-12 gap-6 items-start">
      <div className="col-span-4 space-y-4">
        <Card variant="featured">
          <CardContent className="pt-5 space-y-3">
            <div>
              <p className="font-semibold font-heading text-lg text-on-primary-container">
                Patient Name
              </p>
              <p className="text-xs text-on-primary-container/80">
                Room / Bed · Prescribing Clinician
              </p>
            </div>
            <div className="pt-3 border-t border-on-primary-container/20 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-xl font-bold font-heading text-on-primary-container">
                  {state.medications.length}
                </p>
                <p className="text-xs text-on-primary-container/80">Scheduled</p>
              </div>
              <div>
                <p className="text-xl font-bold font-heading text-on-primary-container">
                  {state.doneCount}
                </p>
                <p className="text-xs text-on-primary-container/80">Recorded</p>
              </div>
              <div>
                <p className="text-xl font-bold font-heading text-on-primary-container">
                  {state.upcomingCount}
                </p>
                <p className="text-xs text-on-primary-container/80">Upcoming</p>
              </div>
            </div>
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
                  <p className="text-xs text-on-surface-variant">
                    {v.time} · {v.note}
                  </p>
                </div>
                <span className="font-mono font-bold text-on-surface">{v.value}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="col-span-8 space-y-6">
        <Card variant="elevated">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">Medication Schedule</CardTitle>
            <Link
              href="/shells/family/history"
              className="text-xs font-medium text-primary hover:underline"
            >
              View administration history
            </Link>
          </CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-outline-variant">
                  {['Medication', 'Dose', 'Window', 'Prescribing Clinician', 'Status'].map(
                    (h) => (
                      <th
                        key={h}
                        className="text-left text-xs font-medium text-on-surface-variant pb-2 pr-4"
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/50">
                {state.medications.map((med) => (
                  <tr key={med.id}>
                    <td className="py-3 pr-4 font-medium text-on-surface">{med.name}</td>
                    <td className="py-3 pr-4 font-mono text-on-surface-variant">{med.dose}</td>
                    <td className="py-3 pr-4 text-on-surface-variant">{med.time}</td>
                    <td className="py-3 pr-4 text-on-surface-variant">{med.prescriber}</td>
                    <td className="py-3">
                      <StatusBadge status={med.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-4">
          <Card variant="tonal">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-base">Care Updates</CardTitle>
              <Link
                href="/shells/family/updates"
                className="text-xs font-medium text-primary hover:underline"
              >
                View all
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {state.updates.map((u) => (
                <div key={u.id} className="text-xs space-y-0.5">
                  <p className="font-semibold text-on-surface">{u.title}</p>
                  <p className="text-on-surface-variant">{u.detail}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card variant="elevated">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-base">Notifications</CardTitle>
              <Link
                href="/shells/family/notifications"
                className="text-xs font-medium text-primary hover:underline"
              >
                View all
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {state.notifications.map((n) => (
                <div key={n.id} className="text-xs space-y-0.5">
                  <p className="font-semibold text-on-surface">{n.title}</p>
                  <p className="text-on-surface-variant">{n.detail}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
<<<<<<< HEAD
=======

        <div className="col-span-8 space-y-6">
          <Card variant="elevated">
            <CardHeader>
              <CardTitle className="text-base">Medication Schedule</CardTitle>
            </CardHeader>
            <CardContent>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-outline-variant">
                    {['Medication', 'Dose', 'Window', 'Prescribing Clinician', 'Status'].map(
                      (h) => (
                        <th
                          key={h}
                          className="text-left text-xs font-medium text-on-surface-variant pb-2 pr-4"
                        >
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/50">
                  {state.medications.map((med) => (
                    <tr key={med.id}>
                      <td className="py-3 pr-4 font-medium text-on-surface">{med.name}</td>
                      <td className="py-3 pr-4 font-mono text-on-surface-variant">{med.dose}</td>
                      <td className="py-3 pr-4 text-on-surface-variant">{med.time}</td>
                      <td className="py-3 pr-4 text-on-surface-variant">{med.prescriber}</td>
                      <td className="py-3">
                        <LocalizedStatusBadge status={med.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-4">
            <Card variant="tonal">
              <CardHeader>
                <CardTitle className="text-base">Care Updates</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {state.updates.map((u) => (
                  <div key={u.id} className="text-xs space-y-0.5">
                    <p className="font-semibold text-on-surface">{u.title}</p>
                    <p className="text-on-surface-variant">{u.detail}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card variant="elevated">
              <CardHeader>
                <CardTitle className="text-base">Notifications</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {state.notifications.map((n) => (
                  <div key={n.id} className="text-xs space-y-0.5">
                    <p className="font-semibold text-on-surface">{n.title}</p>
                    <p className="text-on-surface-variant">{n.detail}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
>>>>>>> 77f0388297a962ad767181a2f26d5ed23b3b12e3
      </div>
    </div>
  );
}
