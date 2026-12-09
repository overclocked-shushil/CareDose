'use client';

import { Button, Card, CardContent, CardHeader, CardTitle, ErrorState, LoadingState } from '@caredose/ui';
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import type { FamilyWorkspaceState } from '@/components/shared/useFamilyWorkspace';

export function FamilyTabletView({ state }: { state: FamilyWorkspaceState }) {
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
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <Card variant="featured">
          <CardContent className="pt-4 space-y-2">
            <p className="font-semibold font-heading text-on-primary-container">
              {state.patientProfile?.displayName ?? 'Patient Record'}
            </p>
            <p className="text-xs text-on-primary-container/80">
              {state.patientProfile
                ? `${state.patientProfile.roomBed} · ${state.patientProfile.maskedHealthId} · ${state.patientProfile.assignedCaregiver}`
                : 'Authorized patient summary'}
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
            <CardTitle className="text-base">Care Updates &amp; Alerts</CardTitle>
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
    </div>
  );
}
