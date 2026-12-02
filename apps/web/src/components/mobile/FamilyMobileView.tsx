'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Card, CardContent, InformationalNotice } from '@caredose/ui';
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import { MobileLayout, type NavItem } from '@/layouts/MobileLayout';
import type { useFamilyWorkspace } from '@/components/shared/useFamilyWorkspace';
import { Bell, ChevronDown, ChevronUp, FileText, Home, Pill } from 'lucide-react';

export function FamilyMobileView({ state }: { state: ReturnType<typeof useFamilyWorkspace> }) {
  const t = useTranslations('shells.patient');
  const tCommon = useTranslations('common');
  const [vitalsOpen, setVitalsOpen] = useState(false);

  const navItems: NavItem[] = [
    { id: 'today', label: 'Schedule', icon: Pill },
    { id: 'history', label: 'History', icon: FileText },
    { id: 'updates', label: 'Updates', icon: Home },
    { id: 'alerts', label: 'Alerts', icon: Bell, badgeCount: state.notifications.length },
  ];

  return (
    <MobileLayout
      title="Patient Name"
      subtitle="Room / Bed · Organization Name"
      navItems={navItems}
      activeNavId={state.activeSection}
      onNavChange={(id) => state.setActiveSection(id as typeof state.activeSection)}
      navAriaLabel="Patient and family mobile navigation"
    >
      <InformationalNotice title={tCommon('safetyTitle')} description={tCommon('safetyBody')} />

      <Card variant="featured">
        <CardContent className="pt-4">
          <div className="space-y-1">
            <p className="font-semibold font-heading text-on-primary-container">Patient Name</p>
            <p className="text-xs text-on-primary-container/80">
              Room / Bed · Prescribing Clinician
            </p>
          </div>
          <div className="mt-3 pt-3 border-t border-on-primary-container/20 grid grid-cols-3 gap-2 text-center">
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

      {state.activeSection === 'today' && (
        <div className="space-y-3">
          {state.medications.map((med) => (
            <Card key={med.id} variant="elevated">
              <CardContent className="py-3 flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Pill className="w-4 h-4 text-primary" aria-hidden />
                    <p className="font-medium text-sm text-on-surface">{med.name}</p>
                  </div>
                  <p className="text-xs text-on-surface-variant mt-0.5 font-mono">
                    {med.dose} · {med.time}
                  </p>
                  <p className="text-xs text-on-surface-variant">{med.prescriber}</p>
                </div>
                <LocalizedStatusBadge status={med.status} />
              </CardContent>
            </Card>
          ))}

          <button
            type="button"
            onClick={() => setVitalsOpen((prev) => !prev)}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-md bg-surface-container border border-outline-variant text-xs font-semibold text-on-surface-variant min-h-[44px]"
            aria-expanded={vitalsOpen}
          >
            <span>Recorded Vitals (Staff Log)</span>
            {vitalsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {vitalsOpen && (
            <div className="space-y-2">
              {state.vitals.map((v) => (
                <Card key={v.label} variant="tonal">
                  <CardContent className="py-3 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-on-surface">{v.label}</p>
                      <p className="text-xs text-on-surface-variant">
                        {v.time} · {v.note}
                      </p>
                    </div>
                    <p className="font-mono font-bold text-on-surface">{v.value}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <p className="text-xs text-center text-on-surface-variant px-2">{t('portalLabel')}</p>
        </div>
      )}

      {state.activeSection === 'history' && (
        <Card variant="tonal">
          <CardContent className="py-6 text-center space-y-2">
            <FileText className="w-8 h-8 text-on-surface-variant mx-auto" aria-hidden />
            <p className="text-sm font-medium text-on-surface">Administration History</p>
            <p className="text-xs text-on-surface-variant">
              Read-only administration history records will appear here.
            </p>
          </CardContent>
        </Card>
      )}

      {state.activeSection === 'updates' && (
        <div className="space-y-3">
          {state.updates.map((u) => (
            <Card key={u.id} variant="tonal">
              <CardContent className="py-3 space-y-1">
                <p className="text-sm font-semibold text-on-surface">{u.title}</p>
                <p className="text-xs text-on-surface-variant">{u.detail}</p>
                <p className="text-[11px] text-on-surface-variant">
                  {u.author} · {u.time}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {state.activeSection === 'alerts' && (
        <div className="space-y-3">
          {state.notifications.map((n) => (
            <Card key={n.id} variant="elevated">
              <CardContent className="py-3 space-y-1">
                <p className="text-sm font-semibold text-on-surface">{n.title}</p>
                <p className="text-xs text-on-surface-variant">{n.detail}</p>
                <p className="text-[11px] text-on-surface-variant">{n.time}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </MobileLayout>
  );
}
