'use client';

import { useState } from 'react';
import { Badge, Button, Card, CardContent, ErrorState, Input, LoadingState } from '@caredose/ui';
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import type { NurseWorkspaceState } from '@/components/shared/useNurseWorkspace';
import {
  AlertTriangle,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Search,
} from 'lucide-react';

export function NurseMobileView({ state }: { state: NurseWorkspaceState }) {
  const [completedOpen, setCompletedOpen] = useState(false);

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
    <div className="space-y-4">
      {/* Compact KPI strip */}
      <div className="grid grid-cols-4 gap-2 bg-surface-container rounded-lg p-2.5 border border-outline-variant text-center">
        <div>
          <p className="text-lg font-bold font-heading text-error">{state.overdueDoses.length}</p>
          <p className="text-[11px] text-on-surface-variant">Overdue</p>
        </div>
        <div>
          <p className="text-lg font-bold font-heading text-warning">{state.dueDoses.length}</p>
          <p className="text-[11px] text-on-surface-variant">Due</p>
        </div>
        <div>
          <p className="text-lg font-bold font-heading text-on-surface-variant">
            {state.upcomingDoses.length}
          </p>
          <p className="text-[11px] text-on-surface-variant">Upcoming</p>
        </div>
        <div>
          <p className="text-lg font-bold font-heading text-success">{state.doneDoses.length}</p>
          <p className="text-[11px] text-on-surface-variant">Done</p>
        </div>
      </div>

      {/* Search and horizontal scrollable filters */}
      <div className="space-y-2.5">
        <div className="relative">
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
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1">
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

      <div className="space-y-3">
        {state.overdueDoses.length > 0 && (
          <div className="flex items-center gap-2 p-3 bg-error/10 border border-error/30 rounded-md">
            <AlertTriangle className="w-4 h-4 text-error shrink-0" aria-hidden />
            <p className="text-xs text-error font-medium">
              {state.overdueDoses.length} overdue reminder(s) require attention.
            </p>
          </div>
        )}

        {state.filteredDoses.length === 0 && (
          <Card variant="elevated">
            <CardContent className="py-6 text-center text-xs text-on-surface-variant">
              {state.doses.length === 0
                ? 'No medication schedules are configured for your assigned residents today. Schedules must be created through the authorized Org Admin workflow.'
                : 'No medication doses match your current search or filter.'}
            </CardContent>
          </Card>
        )}

        {state.activeQueue.map((dose) => (
          <Card key={dose.id} variant={dose.status === 'overdue' ? 'featured' : 'elevated'}>
            <CardContent className="py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="font-semibold text-sm text-on-surface truncate">
                      {dose.residentName}
                    </p>
                    <Badge variant="neutral" className="shrink-0 text-xs">
                      {dose.room}
                    </Badge>
                  </div>
                  <p className="text-sm text-on-surface-variant">
                    {dose.medication} · <span className="font-mono">{dose.dose}</span>
                  </p>
                  <p className="text-xs text-on-surface-variant flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3" aria-hidden />
                    <span className="font-mono">{dose.scheduledTime}</span>
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <LocalizedStatusBadge status={dose.status} />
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
              </div>
            </CardContent>
          </Card>
        ))}

        {state.completedQueue.length > 0 && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setCompletedOpen((prev) => !prev)}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-md bg-surface-container border border-outline-variant text-xs font-semibold text-on-surface-variant uppercase tracking-wide min-h-[44px]"
              aria-expanded={completedOpen}
            >
              <span>Completed Records ({state.completedQueue.length})</span>
              {completedOpen ? (
                <ChevronUp className="w-4 h-4" aria-hidden />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden />
              )}
            </button>
            {completedOpen && (
              <div className="space-y-2.5 mt-2.5">
                {state.completedQueue.map((dose) => (
                  <Card key={dose.id} variant="tonal">
                    <CardContent className="py-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-on-surface truncate">
                          {dose.residentName}
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          {dose.medication} · {dose.scheduledTime}
                        </p>
                      </div>
                      <LocalizedStatusBadge status={dose.status} />
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
