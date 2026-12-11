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
import { Link } from '@/i18n/routing';
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import type { OrgWorkspaceState } from '@/components/shared/useOrgWorkspace';
import { OrgHandoverSection } from '@/components/org/OrgHandoverSection';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle,
  Package,
  Pill,
  Search,
  Settings,
  TrendingUp,
  Users,
} from 'lucide-react';

export function OrgDesktopView({ state }: { state: OrgWorkspaceState }) {
  if (state.loading) {
    return <LoadingState label="Loading organization dashboard..." />;
  }

  if (state.error) {
    return (
      <ErrorState
        title="Unable to load organization dashboard"
        description={state.error}
        action={
          <Button variant="outline" size="compact" onClick={() => void state.refresh()}>
            Retry
          </Button>
        }
      />
    );
  }

  const kpis = state.kpis;
  const kpiCards = [
    {
      label: 'Total Residents',
      value: kpis ? String(kpis.totalResidents) : '—',
      change: 'Active roster',
      icon: Users,
      color: 'text-primary',
    },
    {
      label: 'Active Medications',
      value: kpis ? String(kpis.activeMedications) : '—',
      change: 'Scheduled plans',
      icon: Pill,
      color: 'text-secondary',
    },
    {
      label: 'Overdue Doses',
      value: kpis ? String(kpis.overdueDoses) : '—',
      change: 'Requires follow-up',
      icon: AlertTriangle,
      color: 'text-error',
    },
    {
      label: 'Administered Today',
      value: kpis ? String(kpis.administeredToday) : '—',
      change: 'Current shift',
      icon: CheckCircle,
      color: 'text-success',
    },
    {
      label: 'Low Stock Alerts',
      value: kpis ? String(kpis.lowStockAlerts) : '—',
      change: 'Inventory status',
      icon: Package,
      color: 'text-warning',
    },
    {
      label: 'Adherence Rate',
      value: kpis && kpis.adherenceRate !== null ? `${kpis.adherenceRate}%` : '—',
      change: 'Last 30 days',
      icon: TrendingUp,
      color: 'text-primary',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-6 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} variant="elevated">
              <CardContent className="pt-4 pb-3">
                <Icon className={`w-5 h-5 ${kpi.color} mb-2`} aria-hidden />
                <p className={`text-2xl font-bold font-heading ${kpi.color}`}>{kpi.value}</p>
                <p className="text-xs text-on-surface font-medium mt-0.5">{kpi.label}</p>
                <p className="text-xs text-on-surface-variant mt-0.5">{kpi.change}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-12 gap-6 items-start">
        <div className="col-span-8">
          <Card variant="elevated">
            <CardHeader className="flex flex-col gap-3 pb-3">
              <CardTitle className="text-base">Residents — Today&apos;s Status</CardTitle>
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search
                    className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden
                  />
                  <Input
                    value={state.searchQuery}
                    onChange={(e) => state.setSearchQuery(e.target.value)}
                    placeholder="Search resident..."
                    className="pl-9 w-full"
                    aria-label="Search resident"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['all', 'overdue', 'due', 'administered'] as const).map((status) => (
                    <Button
                      key={status}
                      variant={state.statusFilter === status ? 'primary' : 'outline'}
                      size="compact"
                      className="capitalize"
                      onClick={() => state.setStatusFilter(status)}
                    >
                      {status === 'all' ? 'All' : status}
                    </Button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {state.filteredResidents.length === 0 ? (
                <EmptyState
                  title="No residents found"
                  description="No active residents match the current search or status filter."
                />
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-outline-variant">
                      {['Patient Name', 'Room / Bed', 'Active Meds', 'Last Check', 'Status'].map(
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
                    {state.filteredResidents.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 pr-4 font-medium text-on-surface">{r.name}</td>
                        <td className="py-3 pr-4 text-on-surface-variant">{r.room}</td>
                        <td className="py-3 pr-4 font-mono text-on-surface-variant">
                          {r.activeMeds}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-on-surface-variant">
                          {r.lastCheck}
                        </td>
                        <td className="py-3">
                          <LocalizedStatusBadge status={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="col-span-4 space-y-4">
          <Card variant="tonal">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-primary" aria-hidden />
                Staff &amp; Shifts
              </CardTitle>
              <Link
                href="/shells/org/staff"
                className="text-xs font-medium text-primary hover:underline"
              >
                View all
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {state.staffShifts.length === 0 ? (
                <p className="text-xs text-on-surface-variant">No active or upcoming shifts.</p>
              ) : (
                state.staffShifts.map((s) => (
                  <div key={s.id} className="flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-on-surface">{s.role}</p>
                      <p className="text-on-surface-variant">
                        {s.assignedUnit} · {s.shift}
                      </p>
                    </div>
                    <Badge
                      variant={
                        s.status === 'Active'
                          ? 'success'
                          : s.status === 'Unassigned'
                            ? 'warning'
                            : 'neutral'
                      }
                    >
                      {s.status}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card variant="elevated">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Settings className="w-4 h-4 text-warning" aria-hidden />
                Inventory Overview
              </CardTitle>
              <Link
                href="/shells/org/inventory"
                className="text-xs font-medium text-primary hover:underline"
              >
                View all
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {state.inventory.length === 0 ? (
                <p className="text-xs text-on-surface-variant">No inventory items recorded.</p>
              ) : (
                state.inventory.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-on-surface">{inv.item}</p>
                      <p className="text-on-surface-variant">{inv.stockLevel}</p>
                    </div>
                    <Badge
                      variant={
                        inv.alertState === 'OK'
                          ? 'success'
                          : inv.alertState === 'Reorder'
                            ? 'error'
                            : 'warning'
                      }
                    >
                      {inv.alertState}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <OrgHandoverSection />
    </div>
  );
}
