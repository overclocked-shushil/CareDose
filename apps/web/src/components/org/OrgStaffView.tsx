'use client';

import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
} from '@caredose/ui';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { useOrgWorkspace } from '@/components/shared/useOrgWorkspace';
import type { OrgStaffMemberItem } from '@/components/shared/workspace-data';
import { CalendarClock, Plus, Search, Users } from 'lucide-react';

function getDutyVariant(
  status: OrgStaffMemberItem['dutyStatus'],
): 'success' | 'primary' | 'warning' | 'neutral' {
  if (status === 'On Shift') return 'success';
  if (status === 'Upcoming') return 'primary';
  if (status === 'Unassigned') return 'warning';
  return 'neutral';
}

function StaffFilterControls({ mobile = false }: { mobile?: boolean }) {
  const state = useOrgWorkspace();
  return (
    <div
      className={
        mobile
          ? 'space-y-2.5'
          : 'flex flex-wrap items-center justify-between gap-3 min-w-0'
      }
    >
      <div className={mobile ? 'relative' : 'relative flex-1 min-w-[200px] max-w-sm'}>
        <Search
          className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
          aria-hidden
        />
        <Input
          value={state.staffSearch}
          onChange={(e) => state.setStaffSearch(e.target.value)}
          placeholder="Search staff name, role, or unit..."
          className="pl-9 w-full"
          aria-label="Search staff name, role, or unit"
        />
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {(['all', 'Active', 'Inactive'] as const).map((status) => (
          <Button
            key={status}
            variant={state.staffStatusFilter === status ? 'primary' : 'outline'}
            size="compact"
            className="shrink-0"
            onClick={() => state.setStaffStatusFilter(status)}
          >
            {status === 'all' ? 'All Staff' : status}
          </Button>
        ))}
      </div>
    </div>
  );
}

function StaffMemberCard({ member }: { member: OrgStaffMemberItem }) {
  return (
    <Card variant="elevated">
      <CardContent className="py-3.5 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-sm text-on-surface truncate">{member.name}</p>
            <p className="text-xs text-on-surface-variant">{member.role}</p>
          </div>
          <Badge variant={member.staffStatus === 'Active' ? 'success' : 'neutral'}>
            {member.staffStatus}
          </Badge>
        </div>
        <div className="text-xs text-on-surface-variant space-y-0.5">
          <p>{member.assignedUnit}</p>
          <p className="font-mono">{member.shiftWindow}</p>
        </div>
        <div className="pt-1 flex justify-end">
          <Badge variant={getDutyVariant(member.dutyStatus)}>{member.dutyStatus}</Badge>
        </div>
      </CardContent>
    </Card>
  );
}

export function OrgStaffView() {
  const state = useOrgWorkspace();
  const [addOpen, setAddOpen] = useState(false);
  const [shiftName, setShiftName] = useState('Morning Shift');
  const [shiftWindow, setShiftWindow] = useState<
    'morning_afternoon' | 'afternoon_night' | 'night_morning'
  >('morning_afternoon');
  const [shiftDate, setShiftDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeRange, setTimeRange] = useState('06:00 – 14:00');
  const [assignedUnit, setAssignedUnit] = useState('Care Unit A');
  const [staffUserId, setStaffUserId] = useState('');
  const [shiftError, setShiftError] = useState<string | null>(null);
  const [savingShift, setSavingShift] = useState(false);

  if (state.loading) {
    return <LoadingState label="Loading staff and shift assignments..." />;
  }

  if (state.error) {
    return (
      <ErrorState
        title="Unable to load staff and shifts"
        description={state.error}
        action={
          <Button variant="outline" size="compact" onClick={() => void state.refresh()}>
            Retry
          </Button>
        }
      />
    );
  }

  const summaryCards = [
    { label: 'Total Staff', value: state.staffSummary.totalStaff, color: 'text-primary' },
    {
      label: 'Active Staff',
      value: state.staffSummary.activeStaff,
      color: 'text-success',
    },
    {
      label: 'Currently On Shift',
      value: state.staffSummary.onShift,
      color: 'text-primary',
    },
    {
      label: 'Upcoming Shifts',
      value: state.staffSummary.upcomingShifts,
      color: 'text-on-surface',
    },
    {
      label: 'Unassigned Shifts',
      value: state.staffSummary.unassignedShifts,
      color: 'text-warning',
    },
  ];

  const pageHeader = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-xl font-bold font-heading text-on-surface">Staff &amp; Shifts</h2>
        <p className="text-sm text-on-surface-variant mt-0.5">
          Manage facility staff and shift assignments ({state.timezone}).
        </p>
      </div>
      <Button
        variant="primary"
        onClick={() => {
          setShiftError(null);
          setAddOpen(true);
        }}
        leadingIcon={<Plus className="w-4 h-4" />}
      >
        Assign Shift
      </Button>
    </div>
  );

  const shiftAssignmentsCard = (
    <Card variant="tonal">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-primary" aria-hidden />
          Shift Schedule Assignments ({state.shiftSlots.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {state.shiftSlots.length === 0 ? (
          <EmptyState
            title="No shift assignments"
            description="No shift assignments have been scheduled for today or upcoming dates."
          />
        ) : (
          state.shiftSlots.map((slot) => (
            <div
              key={slot.id}
              className="p-3 rounded-md bg-surface border border-outline-variant/70 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-on-surface">
                  {slot.shiftName} · {slot.assignedUnit}
                </p>
                <p className="text-xs text-on-surface-variant font-mono">{slot.timeRange}</p>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {slot.assignedStaff ?? 'No staff assigned'}
                </p>
              </div>
              <Badge
                variant={
                  slot.status === 'On Shift'
                    ? 'success'
                    : slot.status === 'Unassigned'
                      ? 'warning'
                      : 'neutral'
                }
              >
                {slot.status}
              </Badge>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingShift(true);
    setShiftError(null);
    try {
      await state.createShiftAssignment({
        shiftName: shiftName.trim(),
        shiftWindow,
        shiftDate,
        timeRange: timeRange.trim(),
        assignedUnit: assignedUnit.trim(),
        staffUserId: staffUserId || null,
      });
      setAddOpen(false);
    } catch (err) {
      setShiftError(err instanceof Error ? err.message : 'Failed to create shift assignment');
    } finally {
      setSavingShift(false);
    }
  };

  const addDialog = (
    <Dialog open={addOpen} onOpenChange={setAddOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Shift Assignment</DialogTitle>
          <DialogDescription>
            Schedule a facility shift slot and optionally assign an active staff member.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void handleAssignSubmit(e)} className="space-y-4 mt-2">
          <FormField id="shift-window" label="Shift Window">
            <select
              id="shift-window"
              value={shiftWindow}
              onChange={(e) => {
                const v = e.target.value as
                  | 'morning_afternoon'
                  | 'afternoon_night'
                  | 'night_morning';
                setShiftWindow(v);
                if (v === 'morning_afternoon') {
                  setShiftName('Morning Shift');
                  setTimeRange('06:00 – 14:00');
                } else if (v === 'afternoon_night') {
                  setShiftName('Afternoon Shift');
                  setTimeRange('14:00 – 22:00');
                } else {
                  setShiftName('Night Shift');
                  setTimeRange('22:00 – 06:00');
                }
              }}
              className="w-full min-h-[44px] px-3 rounded-md border border-outline bg-surface text-sm text-on-surface"
            >
              <option value="morning_afternoon">Morning Shift (06:00 – 14:00)</option>
              <option value="afternoon_night">Afternoon Shift (14:00 – 22:00)</option>
              <option value="night_morning">Night Shift (22:00 – 06:00)</option>
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="shift-date" label="Shift Date">
              <Input
                id="shift-date"
                type="date"
                value={shiftDate}
                onChange={(e) => setShiftDate(e.target.value)}
                required
              />
            </FormField>
            <FormField id="shift-time-range" label="Time Range">
              <Input
                id="shift-time-range"
                value={timeRange}
                onChange={(e) => setTimeRange(e.target.value)}
                placeholder="06:00 – 14:00"
                required
              />
            </FormField>
          </div>
          <FormField id="shift-unit" label="Care Unit">
            <Input
              id="shift-unit"
              value={assignedUnit}
              onChange={(e) => setAssignedUnit(e.target.value)}
              placeholder="Care Unit A"
              required
            />
          </FormField>
          <FormField id="shift-staff" label="Assigned Staff Member">
            <select
              id="shift-staff"
              value={staffUserId}
              onChange={(e) => setStaffUserId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-md border border-outline bg-surface text-sm text-on-surface"
            >
              <option value="">Unassigned</option>
              {state.staffMembers
                .filter((m) => m.staffStatus === 'Active')
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
            </select>
          </FormField>
          {shiftError && <p className="text-xs text-error">{shiftError}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={savingShift}>
              {savingShift ? 'Saving...' : 'Save Shift'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );

  const emptyStaffBlock = (
    <EmptyState
      title="No staff members found"
      description="No registered nurses or caregivers match the current search or filter."
    />
  );

  return (
    <>
      <DeviceAdaptiveSwitch
        mobile={() => (
          <div className="space-y-4">
            {pageHeader}
            <div className="grid grid-cols-2 gap-2.5">
              {summaryCards.map((c) => (
                <Card key={c.label} variant="elevated">
                  <CardContent className="py-2.5 text-center">
                    <p className={`text-lg font-bold font-heading ${c.color}`}>{c.value}</p>
                    <p className="text-[11px] text-on-surface-variant">{c.label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
            <StaffFilterControls mobile />
            {state.filteredStaff.length === 0 ? (
              emptyStaffBlock
            ) : (
              <div className="space-y-3">
                {state.filteredStaff.map((member) => (
                  <StaffMemberCard key={member.id} member={member} />
                ))}
              </div>
            )}
            {shiftAssignmentsCard}
          </div>
        )}
        tablet={() => (
          <div className="space-y-5">
            {pageHeader}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {summaryCards.map((c) => (
                <Card key={c.label} variant="elevated">
                  <CardContent className="py-3 text-center">
                    <p className={`text-xl font-bold font-heading ${c.color}`}>{c.value}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5">{c.label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
            <StaffFilterControls />
            {state.filteredStaff.length === 0 ? (
              emptyStaffBlock
            ) : (
              <div className="grid grid-cols-2 gap-4">
                {state.filteredStaff.map((member) => (
                  <StaffMemberCard key={member.id} member={member} />
                ))}
              </div>
            )}
            {shiftAssignmentsCard}
          </div>
        )}
        desktop={() => (
          <div className="space-y-6">
            {pageHeader}
            <div className="grid grid-cols-5 gap-4">
              {summaryCards.map((c) => (
                <Card key={c.label} variant="elevated">
                  <CardContent className="pt-4 pb-3 flex items-center justify-between">
                    <div>
                      <p className={`text-2xl font-bold font-heading ${c.color}`}>{c.value}</p>
                      <p className="text-xs font-medium text-on-surface mt-0.5">{c.label}</p>
                    </div>
                    <Users className="w-5 h-5 text-on-surface-variant" aria-hidden />
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="grid grid-cols-12 gap-6 items-start">
              <div className="col-span-8">
                <Card variant="elevated">
                  <CardHeader className="flex flex-col gap-3 pb-3">
                    <CardTitle className="text-base">
                      Facility Staff Directory ({state.filteredStaff.length})
                    </CardTitle>
                    <StaffFilterControls />
                  </CardHeader>
                  <CardContent>
                    {state.filteredStaff.length === 0 ? (
                      emptyStaffBlock
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-outline-variant">
                              {[
                                'Staff Name',
                                'Role',
                                'Assigned Unit',
                                'Shift Window',
                                'Duty Status',
                                'Staff Status',
                              ].map((h) => (
                                <th
                                  key={h}
                                  className="text-left text-xs font-medium text-on-surface-variant pb-2 pr-4"
                                >
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-outline-variant/50">
                            {state.filteredStaff.map((member) => (
                              <tr key={member.id}>
                                <td className="py-3 pr-4 font-medium text-on-surface">
                                  {member.name}
                                </td>
                                <td className="py-3 pr-4 text-on-surface-variant">{member.role}</td>
                                <td className="py-3 pr-4 text-on-surface-variant">
                                  {member.assignedUnit}
                                </td>
                                <td className="py-3 pr-4 font-mono text-xs text-on-surface-variant">
                                  {member.shiftWindow}
                                </td>
                                <td className="py-3 pr-4">
                                  <Badge variant={getDutyVariant(member.dutyStatus)}>
                                    {member.dutyStatus}
                                  </Badge>
                                </td>
                                <td className="py-3">
                                  <Badge
                                    variant={
                                      member.staffStatus === 'Active' ? 'success' : 'neutral'
                                    }
                                  >
                                    {member.staffStatus}
                                  </Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              <div className="col-span-4">{shiftAssignmentsCard}</div>
            </div>
          </div>
        )}
      />
      {addDialog}
    </>
  );
}
