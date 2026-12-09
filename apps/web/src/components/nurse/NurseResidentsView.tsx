'use client';

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
} from '@caredose/ui';
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { useNurseWorkspace } from '@/components/shared/useNurseWorkspace';
import type { NurseResidentCareStatus, NurseResidentItem } from '@/components/shared/workspace-data';
import { Search, ShieldCheck, UserCheck, Users } from 'lucide-react';

const RESIDENT_FILTERS: readonly ('all' | NurseResidentCareStatus)[] = [
  'all',
  'Active Care',
  'Follow-up Needed',
  'Routine Monitoring',
];

function getCareStatusVariant(
  status: NurseResidentCareStatus,
): 'primary' | 'warning' | 'neutral' {
  if (status === 'Follow-up Needed') return 'warning';
  if (status === 'Active Care') return 'primary';
  return 'neutral';
}

function ResidentFilterControls({
  search,
  onSearchChange,
  filter,
  onFilterChange,
  mobile = false,
}: {
  search: string;
  onSearchChange: (val: string) => void;
  filter: 'all' | NurseResidentCareStatus;
  onFilterChange: (val: 'all' | NurseResidentCareStatus) => void;
  mobile?: boolean;
}) {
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
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search resident, masked ID, or room..."
          className="pl-9 w-full"
          aria-label="Search resident, masked ID, or room"
        />
      </div>
      <div
        className={
          mobile
            ? 'flex items-center gap-1.5 overflow-x-auto max-w-full pb-1'
            : 'flex flex-wrap items-center gap-1.5 min-w-0'
        }
      >
        {RESIDENT_FILTERS.map((status) => (
          <Button
            key={status}
            variant={filter === status ? 'primary' : 'outline'}
            size="compact"
            className="shrink-0"
            onClick={() => onFilterChange(status)}
          >
            {status === 'all' ? 'All' : status}
          </Button>
        ))}
      </div>
    </div>
  );
}

function ResidentCard({ resident }: { resident: NurseResidentItem }) {
  return (
    <Card variant={resident.residentStatus === 'Follow-up Needed' ? 'featured' : 'elevated'}>
      <CardContent className="py-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-sm text-on-surface truncate">{resident.name}</p>
            <p className="text-xs font-mono text-on-surface-variant mt-0.5">
              {resident.maskedHealthId}
            </p>
          </div>
          <Badge variant={getCareStatusVariant(resident.residentStatus)}>
            {resident.residentStatus}
          </Badge>
        </div>

        <div className="text-xs text-on-surface-variant space-y-1">
          <p>{resident.roomBed}</p>
          <p className="flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span>{resident.assignedCaregiver}</span>
          </p>
        </div>

        <div className="pt-1 flex items-center justify-between gap-2">
          <span className="text-xs text-on-surface-variant">Current Round:</span>
          <LocalizedStatusBadge status={resident.doseStatus} />
        </div>
      </CardContent>
    </Card>
  );
}

export function NurseResidentsView() {
  const state = useNurseWorkspace();
  const followUpCount = state.residents.filter(
    (r) => r.residentStatus === 'Follow-up Needed',
  ).length;
  const activeCareCount = state.residents.filter(
    (r) => r.residentStatus === 'Active Care',
  ).length;

  const summaryCards = [
    { label: 'Total Residents', value: state.residents.length, color: 'text-primary' },
    { label: 'Active Care', value: activeCareCount, color: 'text-primary' },
    { label: 'Follow-up Needed', value: followUpCount, color: 'text-warning' },
  ];

  if (state.loading) {
    return <LoadingState label="Loading residents..." />;
  }

  if (state.error) {
    return (
      <ErrorState
        title="Unable to load residents"
        description={state.error}
        action={
          <Button variant="outline" size="compact" onClick={() => void state.refresh()}>
            Retry
          </Button>
        }
      />
    );
  }

  if (state.residents.length === 0) {
    return (
      <EmptyState
        title="No residents assigned"
        description="No active residents are currently assigned to your care scope in this organization."
      />
    );
  }

  return (
    <DeviceAdaptiveSwitch
      mobile={() => (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 bg-surface-container rounded-lg p-2.5 border border-outline-variant text-center">
            {summaryCards.map((item) => (
              <div key={item.label}>
                <p className={`text-lg font-bold font-heading ${item.color}`}>{item.value}</p>
                <p className="text-[11px] text-on-surface-variant">{item.label}</p>
              </div>
            ))}
          </div>

          <ResidentFilterControls
            search={state.residentSearch}
            onSearchChange={state.setResidentSearch}
            filter={state.residentStatusFilter}
            onFilterChange={state.setResidentStatusFilter}
            mobile
          />

          <div className="space-y-3">
            {state.filteredResidents.length === 0 ? (
              <Card variant="tonal">
                <CardContent className="py-6 text-center text-sm text-on-surface-variant">
                  No residents match the current filter.
                </CardContent>
              </Card>
            ) : (
              state.filteredResidents.map((resident) => (
                <ResidentCard key={resident.id} resident={resident} />
              ))
            )}
          </div>
        </div>
      )}
      tablet={() => (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3">
            {summaryCards.map((item) => (
              <Card key={item.label} variant="elevated">
                <CardContent className="py-3 text-center">
                  <p className={`text-2xl font-bold font-heading ${item.color}`}>{item.value}</p>
                  <p className="text-xs text-on-surface-variant">{item.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <ResidentFilterControls
            search={state.residentSearch}
            onSearchChange={state.setResidentSearch}
            filter={state.residentStatusFilter}
            onFilterChange={state.setResidentStatusFilter}
          />

          <div className="grid grid-cols-2 gap-4">
            {state.filteredResidents.map((resident) => (
              <ResidentCard key={resident.id} resident={resident} />
            ))}
          </div>
        </div>
      )}
      desktop={() => (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-4">
            {summaryCards.map((item) => (
              <Card key={item.label} variant="elevated">
                <CardContent className="pt-4 pb-3 flex items-center justify-between">
                  <div>
                    <p className={`text-2xl font-bold font-heading ${item.color}`}>{item.value}</p>
                    <p className="text-xs font-medium text-on-surface mt-0.5">{item.label}</p>
                  </div>
                  <Users className="w-5 h-5 text-on-surface-variant" aria-hidden />
                </CardContent>
              </Card>
            ))}
          </div>

          <Card variant="elevated">
            <CardHeader className="flex flex-col gap-3 pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">Residents Directory</CardTitle>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="compact" onClick={() => void state.refresh()}>
                    Refresh
                  </Button>
                  <Badge variant="neutral" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
                    Health IDs Masked
                  </Badge>
                </div>
              </div>
              <ResidentFilterControls
                search={state.residentSearch}
                onSearchChange={state.setResidentSearch}
                filter={state.residentStatusFilter}
                onFilterChange={state.setResidentStatusFilter}
              />
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-outline-variant">
                      {[
                        'Resident Name',
                        'Health ID',
                        'Room / Bed',
                        'Assigned Caregiver',
                        'Resident Status',
                        'Current Round',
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
                    {state.filteredResidents.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-6 text-center text-sm text-on-surface-variant"
                        >
                          No residents match the current filter.
                        </td>
                      </tr>
                    ) : (
                      state.filteredResidents.map((resident) => (
                        <tr key={resident.id}>
                          <td className="py-3 pr-4 font-medium text-on-surface">
                            {resident.name}
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs text-on-surface-variant">
                            {resident.maskedHealthId}
                          </td>
                          <td className="py-3 pr-4 text-on-surface-variant">{resident.roomBed}</td>
                          <td className="py-3 pr-4 text-on-surface-variant">
                            {resident.assignedCaregiver}
                          </td>
                          <td className="py-3 pr-4">
                            <Badge variant={getCareStatusVariant(resident.residentStatus)}>
                              {resident.residentStatus}
                            </Badge>
                          </td>
                          <td className="py-3">
                            <LocalizedStatusBadge status={resident.doseStatus} />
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
      )}
    />
  );
}
