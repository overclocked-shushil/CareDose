'use client';

import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@caredose/ui';
import { Link } from '@/i18n/routing';
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import type { FamilyWorkspaceState } from '@/components/shared/useFamilyWorkspace';

export function FamilyDesktopView({ state }: { state: FamilyWorkspaceState }) {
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
    <div className="grid grid-cols-12 gap-6 items-start">
      <div className="col-span-4 space-y-4">
        <Card variant="featured">
          <CardContent className="pt-5 space-y-3">
            <div>
              <p className="font-semibold font-heading text-lg text-on-primary-container">
                {state.patientProfile?.displayName ?? 'Patient Record'}
              </p>
              <p className="text-xs text-on-primary-container/80">
                {state.patientProfile
                  ? `${state.patientProfile.roomBed} · ${state.patientProfile.maskedHealthId} · ${state.patientProfile.assignedCaregiver}`
                  : 'Authorized patient summary'}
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
            {state.vitals.length === 0 ? (
              <p className="text-xs text-on-surface-variant">No staff vital logs recorded yet.</p>
            ) : (
              state.vitals.map((v) => (
                <div
                  key={v.id ?? `${v.label}-${v.time}`}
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
              ))
            )}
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
            {state.medications.length === 0 ? (
              <EmptyState
                title="No active medication schedules"
                description="No scheduled medications are currently recorded for this resident."
              />
            ) : (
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
            )}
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
      </div>
    </div>
  );
}
