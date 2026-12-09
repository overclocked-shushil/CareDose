'use client';

import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  Input,
  LoadingState,
} from '@caredose/ui';
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import { Link } from '@/i18n/routing';
import type { NurseWorkspaceState } from '@/components/shared/useNurseWorkspace';
import { AlertTriangle, CheckCircle, Clock, Search } from 'lucide-react';

export function NurseDesktopView({ state }: { state: NurseWorkspaceState }) {
  if (state.loading) {
    return <LoadingState label="Loading MAR schedule..." />;
  }

  if (state.error) {
    return (
      <ErrorState
        title="Unable to load MAR schedule"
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
    <div className="space-y-6">
      {/* 4-column KPI strip */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Overdue Reminders', count: state.overdueDoses.length, color: 'text-error' },
          { label: 'Due Now', count: state.dueDoses.length, color: 'text-warning' },
          { label: 'Upcoming Window', count: state.upcomingDoses.length, color: 'text-primary' },
          { label: 'Recorded Today', count: state.doneDoses.length, color: 'text-success' },
        ].map((kpi) => (
          <Card key={kpi.label} variant="elevated">
            <CardContent className="pt-4 pb-3">
              <p className={`text-2xl font-bold font-heading ${kpi.color}`}>{kpi.count}</p>
              <p className="text-xs font-medium text-on-surface mt-0.5">{kpi.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Multi-column desktop workspace */}
      <div className="grid grid-cols-12 gap-6 items-start">
        <div className="col-span-12 xl:col-span-8 min-w-0">
          <Card variant="elevated" className="min-w-0">
            <CardHeader className="flex flex-col gap-3 pb-3">
              <CardTitle className="text-base">Today&apos;s Medication Administration Log</CardTitle>
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search
                    className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden
                  />
                  <Input
                    value={state.searchQuery}
                    onChange={(e) => state.setSearchQuery(e.target.value)}
                    placeholder="Search patient or medication..."
                    className="pl-9 w-full"
                    aria-label="Search patient or medication"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  {(['all', 'overdue', 'due', 'upcoming', 'delayed', 'administered', 'refused', 'not_given'] as const).map(
                    (status) => (
                      <Button
                        key={status}
                        variant={state.statusFilter === status ? 'primary' : 'outline'}
                        size="compact"
                        className="shrink-0 capitalize"
                        onClick={() => state.setStatusFilter(status)}
                      >
                        {status === 'all' ? 'All' : status.replace('_', ' ')}
                      </Button>
                    ),
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-outline-variant">
                      {['Patient', 'Room / Bed', 'Medication', 'Window', 'Status', 'Action'].map(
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
                    {state.filteredDoses.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-8 text-center text-xs text-on-surface-variant"
                        >
                          {state.doses.length === 0
                            ? 'No medication schedules are configured for your assigned residents today. Schedules must be created through the authorized Org Admin workflow.'
                            : 'No medication doses match your current search or filter.'}
                        </td>
                      </tr>
                    ) : (
                      state.filteredDoses.map((dose) => (
                        <tr key={dose.id}>
                          <td className="py-3 pr-4 font-medium text-on-surface">
                            {dose.residentName}
                          </td>
                          <td className="py-3 pr-4 text-on-surface-variant">{dose.room}</td>
                          <td className="py-3 pr-4 text-on-surface-variant">
                            {dose.medication} · <span className="font-mono">{dose.dose}</span>
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs text-on-surface-variant">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" aria-hidden />
                              {dose.scheduledTime}
                            </span>
                          </td>
                          <td className="py-3 pr-4">
                            <LocalizedStatusBadge status={dose.status} />
                          </td>
                          <td className="py-3">
                            {dose.status === 'due' ||
                            dose.status === 'overdue' ||
                            dose.status === 'delayed' ? (
                              <Button
                                variant="primary"
                                size="compact"
                                onClick={() => state.handleRecord(dose.id)}
                                leadingIcon={<CheckCircle className="w-3.5 h-3.5" />}
                              >
                                Record
                              </Button>
                            ) : (
                              <span className="text-xs text-on-surface-variant">—</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="col-span-12 xl:col-span-4 min-w-0 space-y-4">
          <Card variant="tonal">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-base">Shift Overview</CardTitle>
              <Link
                href="/shells/nurse/shift"
                className="text-xs font-medium text-primary hover:underline"
              >
                View details
              </Link>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-on-surface-variant">
              <p>
                <strong className="text-on-surface">Caregiver:</strong>{' '}
                {state.activeShift?.assignedStaffName ?? 'No active shift assigned'}
              </p>
              <p>
                <strong className="text-on-surface">Facility:</strong>{' '}
                {state.organizationName || '—'}
              </p>
              <p>
                <strong className="text-on-surface">Shift Window:</strong>{' '}
                {state.activeShift
                  ? `${state.activeShift.shiftName} · ${state.activeShift.timeRange}`
                  : 'No active shift'}
              </p>
            </CardContent>
          </Card>

          <Card variant="elevated">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-base flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-error" aria-hidden />
                Alert Notifications
              </CardTitle>
              <Link
                href="/shells/nurse/alerts"
                className="text-xs font-medium text-primary hover:underline"
              >
                All alerts
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {state.overdueDoses.length === 0 ? (
                <p className="text-xs text-on-surface-variant">No overdue reminders.</p>
              ) : (
                state.overdueDoses.map((dose) => (
                  <div
                    key={dose.id}
                    className="p-3 rounded-md bg-error/10 border border-error/25 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-on-surface truncate">
                        {dose.residentName}
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        {dose.medication} · {dose.scheduledTime}
                      </p>
                    </div>
                    <Button
                      variant="primary"
                      size="compact"
                      onClick={() => state.handleRecord(dose.id)}
                    >
                      Record
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
