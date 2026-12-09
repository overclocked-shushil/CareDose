'use client';

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  LoadingState,
} from '@caredose/ui';
import { Link } from '@/i18n/routing';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { useNurseWorkspace } from '@/components/shared/useNurseWorkspace';
import { Bell, Building2, CalendarClock, CheckCircle, Clock, UserCheck } from 'lucide-react';

export function NurseShiftView() {
  const state = useNurseWorkspace();

  if (state.loading) {
    return <LoadingState label="Loading shift overview..." />;
  }

  if (state.error) {
    return (
      <ErrorState
        title="Unable to load shift overview"
        description={state.error}
        action={
          <Button variant="outline" size="compact" onClick={() => void state.refresh()}>
            Retry
          </Button>
        }
      />
    );
  }

  const shiftMetrics = [
    { label: 'Due Medications', count: state.dueDoses.length, color: 'text-warning' },
    {
      label: 'Overdue Medications',
      count: state.overdueDoses.length,
      color: 'text-error',
    },
    {
      label: 'Recorded Summary',
      count: `${state.doneDoses.length}/${state.doses.length}`,
      color: 'text-success',
    },
    { label: 'Pending Alerts', count: state.alerts.length, color: 'text-primary' },
  ];

  const shiftDetailsCard = (
    <Card variant="tonal">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="text-base">Current Shift Information</CardTitle>
        <Button variant="outline" size="compact" onClick={() => void state.refresh()}>
          Refresh
        </Button>
      </CardHeader>
      <CardContent className="space-y-2.5 text-sm text-on-surface-variant">
        <p className="flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-primary shrink-0" aria-hidden />
          <span>
            <strong className="text-on-surface">Assigned Staff:</strong>{' '}
            {state.activeShift?.assignedStaffName ?? 'Unassigned'}
          </span>
        </p>
        <p className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-primary shrink-0" aria-hidden />
          <span>
            <strong className="text-on-surface">Facility:</strong>{' '}
            {state.organizationName || 'Organization'}
            {state.activeShift?.assignedUnit ? ` · ${state.activeShift.assignedUnit}` : ''}
          </span>
        </p>
        <p className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-primary shrink-0" aria-hidden />
          <span>
            <strong className="text-on-surface">Active Shift:</strong>{' '}
            {state.activeShift
              ? `${state.activeShift.shiftName} (${state.activeShift.timeRange})`
              : 'No active shift assigned'}
          </span>
        </p>
      </CardContent>
    </Card>
  );

  const recordingSummaryCard = (
    <Card variant="elevated">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-success" aria-hidden />
          Administration Recording Summary
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs text-on-surface-variant">
        <div className="flex items-center justify-between py-1.5 border-b border-outline-variant/50">
          <span>Administered</span>
          <span className="font-mono font-semibold text-on-surface">
            {state.administeredDoses.length}
          </span>
        </div>
        <div className="flex items-center justify-between py-1.5 border-b border-outline-variant/50">
          <span>Refused</span>
          <span className="font-mono font-semibold text-on-surface">
            {state.refusedDoses.length}
          </span>
        </div>
        <div className="flex items-center justify-between py-1.5 border-b border-outline-variant/50">
          <span>Remaining Due / Overdue</span>
          <span className="font-mono font-semibold text-on-surface">
            {state.dueDoses.length + state.overdueDoses.length}
          </span>
        </div>
        <div className="flex items-center justify-between py-1.5">
          <span>Upcoming in Shift</span>
          <span className="font-mono font-semibold text-on-surface">
            {state.upcomingDoses.length}
          </span>
        </div>
      </CardContent>
    </Card>
  );

  const scheduleCard = (
    <Card variant="elevated">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-primary" aria-hidden />
          Shift Schedule Windows
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {state.shiftSchedule.map((item) => (
          <div
            key={item.id}
            className="p-3 rounded-md bg-surface-container border border-outline-variant/70 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-on-surface">{item.windowLabel}</p>
              <p className="text-xs text-on-surface-variant font-mono">
                {item.timeRange} · {item.assignedUnit}
              </p>
            </div>
            <Badge variant={item.status === 'Active' ? 'primary' : 'neutral'}>{item.status}</Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );

  const pendingAlertsCard = (
    <Card variant="elevated">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Bell className="w-4 h-4 text-error" aria-hidden />
          Pending Alerts ({state.alerts.length})
        </CardTitle>
        <Link
          href="/shells/nurse/alerts"
          className="text-xs font-medium text-primary hover:underline"
        >
          Open Alerts
        </Link>
      </CardHeader>
      <CardContent className="space-y-2 text-xs text-on-surface-variant">
        <p>
          Derived from current sample MAR entries and follow-up records:{' '}
          <strong className="text-on-surface">{state.overdueDoses.length} overdue</strong>,{' '}
          <strong className="text-on-surface">{state.dueDoses.length} due</strong>, plus{' '}
          <strong className="text-on-surface">
            {state.alerts.length - state.overdueDoses.length - state.dueDoses.length}
          </strong>{' '}
          refused / missed / delayed / not given follow-up items.
        </p>
      </CardContent>
    </Card>
  );

  return (
    <DeviceAdaptiveSwitch
      mobile={() => (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            {shiftMetrics.map((m) => (
              <Card key={m.label} variant="elevated">
                <CardContent className="py-3 text-center">
                  <p className={`text-xl font-bold font-heading ${m.color}`}>{m.count}</p>
                  <p className="text-[11px] text-on-surface-variant mt-0.5">{m.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          {shiftDetailsCard}
          {recordingSummaryCard}
          {scheduleCard}
          {pendingAlertsCard}
        </div>
      )}
      tablet={() => (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {shiftMetrics.map((m) => (
              <Card key={m.label} variant="elevated">
                <CardContent className="py-3 text-center">
                  <p className={`text-2xl font-bold font-heading ${m.color}`}>{m.count}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">{m.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4 items-start">
            <div className="space-y-4">
              {shiftDetailsCard}
              {recordingSummaryCard}
            </div>
            <div className="space-y-4">
              {scheduleCard}
              {pendingAlertsCard}
            </div>
          </div>
        </div>
      )}
      desktop={() => (
        <div className="space-y-6">
          <div className="grid grid-cols-4 gap-4">
            {shiftMetrics.map((m) => (
              <Card key={m.label} variant="elevated">
                <CardContent className="pt-4 pb-3">
                  <p className={`text-2xl font-bold font-heading ${m.color}`}>{m.count}</p>
                  <p className="text-xs font-medium text-on-surface mt-0.5">{m.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="grid grid-cols-12 gap-6 items-start">
            <div className="col-span-12 lg:col-span-7 space-y-4">
              {scheduleCard}
              {recordingSummaryCard}
            </div>
            <div className="col-span-12 lg:col-span-5 space-y-4">
              {shiftDetailsCard}
              {pendingAlertsCard}
            </div>
          </div>
        </div>
      )}
    />
  );
}
