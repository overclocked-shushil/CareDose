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
  FormField,
  Input,
} from '@caredose/ui';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { useOrgWorkspace } from '@/components/shared/useOrgWorkspace';
import type { OrgStaffMemberItem } from '@/components/shared/workspace-data';
import { CalendarClock, Plus, Search, Users } from 'lucide-react';

function getDutyVariant(
  status: OrgStaffMemberItem['dutyStatus'],
): 'success' | 'primary' | 'neutral' {
  if (status === 'On Shift') return 'success';
  if (status === 'Upcoming') return 'primary';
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
  const [name, setName] = useState('');
  const [role, setRole] = useState<OrgStaffMemberItem['role']>('Nurse / Caregiver');
  const [assignedUnit, setAssignedUnit] = useState('Care Unit A');
  const [shiftWindow, setShiftWindow] = useState('Morning (06:00 – 14:00 IST)');

  const summaryCards = [
    { label: 'Total Staff (Sample)', value: state.staffSummary.totalStaff, color: 'text-primary' },
    {
      label: 'Active Staff (Sample)',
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
          Manage facility staff and shift assignments.
        </p>
      </div>
      <Button
        variant="primary"
        onClick={() => setAddOpen(true)}
        leadingIcon={<Plus className="w-4 h-4" />}
      >
        Add Staff Member
      </Button>
    </div>
  );

  const shiftAssignmentsCard = (
    <Card variant="tonal">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-primary" aria-hidden />
          Shift Schedule Assignments (Sample Data)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {state.shiftSlots.map((slot) => (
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
        ))}
      </CardContent>
    </Card>
  );

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    state.addPreviewStaffMember({
      name: name.trim(),
      role,
      assignedUnit: assignedUnit.trim() || 'Care Unit A',
      shiftWindow: shiftWindow.trim() || 'Morning (06:00 – 14:00 IST)',
      dutyStatus: 'Upcoming',
      staffStatus: 'Active',
    });
    setName('');
    setAddOpen(false);
  };

  const addDialog = (
    <Dialog open={addOpen} onOpenChange={setAddOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Staff Member (Development Preview)</DialogTitle>
          <DialogDescription>
            Development preview form — entries are added to the current browser session only and
            are not saved to a backend database.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleAddSubmit} className="space-y-4 mt-2">
          <FormField id="staff-name" label="Staff Name">
            <Input
              id="staff-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Staff Member 6"
              required
            />
          </FormField>
          <FormField id="staff-role" label="Role">
            <select
              id="staff-role"
              value={role}
              onChange={(e) => setRole(e.target.value as OrgStaffMemberItem['role'])}
              className="w-full min-h-[44px] px-3 rounded-md border border-outline bg-surface text-sm text-on-surface"
            >
              <option value="Nurse / Caregiver">Nurse / Caregiver</option>
              <option value="Senior Caregiver">Senior Caregiver</option>
              <option value="Shift Coordinator">Shift Coordinator</option>
              <option value="Care Aide">Care Aide</option>
            </select>
          </FormField>
          <FormField id="staff-unit" label="Assigned Unit">
            <Input
              id="staff-unit"
              value={assignedUnit}
              onChange={(e) => setAssignedUnit(e.target.value)}
              placeholder="Care Unit A"
            />
          </FormField>
          <FormField id="staff-shift" label="Shift Window">
            <Input
              id="staff-shift"
              value={shiftWindow}
              onChange={(e) => setShiftWindow(e.target.value)}
              placeholder="Morning (06:00 – 14:00 IST)"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Add to Session Preview
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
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
            <div className="space-y-3">
              {state.filteredStaff.map((member) => (
                <StaffMemberCard key={member.id} member={member} />
              ))}
            </div>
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
            <div className="grid grid-cols-2 gap-4">
              {state.filteredStaff.map((member) => (
                <StaffMemberCard key={member.id} member={member} />
              ))}
            </div>
            {shiftAssignmentsCard}
          </div>
        )}
        desktop={() => (
          <div className="space-y-6">
            {pageHeader}
            <div className="grid grid-cols-5 gap-4">
              {summaryCards.map((c) => (
                <Card key={c.label} variant="elevated">
                  <CardContent className="pt-4 pb-3">
                    <p className={`text-2xl font-bold font-heading ${c.color}`}>{c.value}</p>
                    <p className="text-xs font-medium text-on-surface mt-0.5">{c.label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="grid grid-cols-12 gap-6 items-start">
              <div className="col-span-12 xl:col-span-8 min-w-0">
                <Card variant="elevated">
                  <CardHeader className="flex flex-col gap-3 pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Users className="w-4 h-4 text-primary" aria-hidden />
                        Staff Directory (Sample Data)
                      </CardTitle>
                      <Badge variant="neutral">{state.filteredStaff.length} Listed</Badge>
                    </div>
                    <StaffFilterControls />
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-outline-variant">
                            {[
                              'Staff Member',
                              'Role',
                              'Assigned Unit',
                              'Shift Window',
                              'Duty Status',
                              'Status',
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
                  </CardContent>
                </Card>
              </div>

              <div className="col-span-12 xl:col-span-4 min-w-0">{shiftAssignmentsCard}</div>
            </div>
          </div>
        )}
      />
      {addDialog}
    </>
  );
}
