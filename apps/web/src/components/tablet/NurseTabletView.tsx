'use client';

import { Badge, Button, Card, CardContent, ErrorState, Input, LoadingState } from '@caredose/ui';
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import type { NurseWorkspaceState } from '@/components/shared/useNurseWorkspace';
import { CheckCircle, Clock, Search } from 'lucide-react';

export function NurseTabletView({ state }: { state: NurseWorkspaceState }) {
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
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Overdue', count: state.overdueDoses.length, color: 'text-error' },
          { label: 'Due Now', count: state.dueDoses.length, color: 'text-warning' },
          { label: 'Upcoming', count: state.upcomingDoses.length, color: 'text-on-surface-variant' },
          { label: 'Completed', count: state.doneDoses.length, color: 'text-success' },
        ].map((kpi) => (
          <Card key={kpi.label} variant="elevated">
            <CardContent className="py-3 text-center">
              <p className={`text-2xl font-bold font-heading ${kpi.color}`}>{kpi.count}</p>
              <p className="text-xs text-on-surface-variant">{kpi.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 min-w-0">
        <div className="relative flex-1 min-w-[200px] w-full sm:w-auto">
          <Search
            className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden
          />
          <Input
            value={state.searchQuery}
            onChange={(e) => state.setSearchQuery(e.target.value)}
            placeholder="Search patient, room, or medication..."
            className="pl-9 w-full"
            aria-label="Search patient, room, or medication"
          />
        </div>
        <div className="flex flex-wrap gap-1.5 min-w-0">
          {(['all', 'overdue', 'due', 'upcoming', 'administered'] as const).map((status) => (
            <Button
              key={status}
              variant={state.statusFilter === status ? 'primary' : 'outline'}
              size="compact"
              className="shrink-0 capitalize"
              onClick={() => state.setStatusFilter(status)}
            >
              {status === 'all' ? 'All' : status}
            </Button>
          ))}
        </div>
      </div>

      {state.filteredDoses.length === 0 ? (
        <Card variant="elevated">
          <CardContent className="py-8 text-center text-xs text-on-surface-variant">
            {state.doses.length === 0
              ? 'No medication schedules are configured for your assigned residents today. Schedules must be created through the authorized Org Admin workflow.'
              : 'No medication doses match your current search or filter.'}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {state.filteredDoses.map((dose) => (
            <Card key={dose.id} variant={dose.status === 'overdue' ? 'featured' : 'elevated'}>
              <CardContent className="py-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-on-surface truncate">
                      {dose.residentName}
                    </p>
                    <Badge variant="neutral" className="mt-1">
                      {dose.room}
                    </Badge>
                  </div>
                  <LocalizedStatusBadge status={dose.status} />
                </div>
                <p className="text-sm text-on-surface-variant">
                  {dose.medication} · <span className="font-mono">{dose.dose}</span>
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-on-surface-variant flex items-center gap-1 font-mono">
                    <Clock className="w-3.5 h-3.5" aria-hidden />
                    {dose.scheduledTime}
                  </span>
                  {(dose.status === 'due' ||
                    dose.status === 'overdue' ||
                    dose.status === 'delayed') && (
                    <Button
                      variant="primary"
                      size="compact"
                      onClick={() => state.handleRecord(dose.id)}
                      leadingIcon={<CheckCircle className="w-3.5 h-3.5" />}
                    >
                      Record
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
