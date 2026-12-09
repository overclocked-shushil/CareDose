'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Card, CardContent, ErrorState, LoadingState } from '@caredose/ui';
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import type { FamilyWorkspaceState } from '@/components/shared/useFamilyWorkspace';
import { ChevronDown, ChevronUp, Pill } from 'lucide-react';

export function FamilyMobileView({ state }: { state: FamilyWorkspaceState }) {
  const t = useTranslations('shells.patient');
  const [vitalsOpen, setVitalsOpen] = useState(false);

  if (state.loading) {
    return <LoadingState label="Loading patient portal..." />;
  }

  if (state.error) {
    return (
      <ErrorState
        title="Unable to load patient portal"
        description={state.error}
        action={
          <Button variant="outline" size="compact" onClick={() => void state.refresh()}>
            Retry
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <Card variant="featured">
        <CardContent className="pt-4">
          <div className="space-y-1">
            <p className="font-semibold font-heading text-on-primary-container">
              {state.patientProfile?.displayName ?? 'Patient Record'}
            </p>
            <p className="text-xs text-on-primary-container/80">
              {state.patientProfile
                ? `${state.patientProfile.roomBed} · ${state.patientProfile.maskedHealthId}`
                : 'Authorized patient summary'}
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
    </div>
  );
}
