'use client';

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
} from '@caredose/ui';
<<<<<<< HEAD
import { Link } from '@/i18n/routing';
import type { OrgWorkspaceState } from '@/components/shared/useOrgWorkspace';
=======
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import { DesktopLayout } from '@/layouts/DesktopLayout';
import type { NavItem } from '@/layouts/MobileLayout';
import type { useOrgWorkspace } from '@/components/shared/useOrgWorkspace';
>>>>>>> 77f0388297a962ad767181a2f26d5ed23b3b12e3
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

const KPI_CARDS = [
  { label: 'Total Residents', value: '—', change: 'Active roster', icon: Users, color: 'text-primary' },
  { label: 'Active Medications', value: '—', change: 'Scheduled plans', icon: Pill, color: 'text-secondary' },
  { label: 'Overdue Doses', value: '—', change: 'Requires follow-up', icon: AlertTriangle, color: 'text-error' },
  { label: 'Administered Today', value: '—', change: 'Current shift', icon: CheckCircle, color: 'text-success' },
  { label: 'Low Stock Alerts', value: '—', change: 'Inventory status', icon: Package, color: 'text-warning' },
  { label: 'Adherence Rate', value: '—', change: 'Last 30 days', icon: TrendingUp, color: 'text-primary' },
];

export function OrgDesktopView({ state }: { state: OrgWorkspaceState }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-6 gap-4">
        {KPI_CARDS.map((kpi) => {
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
              {state.staffShifts.map((s) => (
                <div key={s.id} className="flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-on-surface">{s.role}</p>
                    <p className="text-on-surface-variant">
                      {s.assignedUnit} · {s.shift}
                    </p>
                  </div>
                  <Badge variant={s.status === 'Active' ? 'success' : 'neutral'}>{s.status}</Badge>
                </div>
              ))}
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
              {state.inventory.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-on-surface">{inv.item}</p>
                    <p className="text-on-surface-variant">{inv.stockLevel}</p>
                  </div>
                  <Badge variant={inv.alertState === 'OK' ? 'success' : 'warning'}>
                    {inv.alertState}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
