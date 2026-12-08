'use client';

import { useState } from 'react';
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
import type { PlatformWorkspaceState } from '@/components/shared/usePlatformWorkspace';
import { CreateOrganizationDialog } from '@/components/platform/CreateOrganizationDialog';
import {
  AlertTriangle,
  Building2,
  CheckCircle,
  Clock,
  Plus,
  RefreshCw,
  Search,
  TrendingUp,
  Users,
} from 'lucide-react';

function renderOrgStatusBadge(status: string) {
  if (status === 'active') {
    return <Badge variant="success">Active</Badge>;
  }
  if (status === 'pending') {
    return <Badge variant="warning">Pending</Badge>;
  }
  return <Badge variant="outline">Inactive</Badge>;
}

export function PlatformDesktopView({ state }: { state: PlatformWorkspaceState }) {
  const [createOpen, setCreateOpen] = useState(false);

  const kpiCards = [
    {
      label: 'Total Organizations',
      value: state.orgsLoading ? '—' : String(state.totalOrganizationsCount),
      icon: Building2,
      color: 'text-primary',
    },
    { label: 'Total Residents', value: '—', icon: Users, color: 'text-secondary' },
    {
      label: 'Active Organizations',
      value: state.orgsLoading ? '—' : String(state.activeOrganizationsCount),
      icon: CheckCircle,
      color: 'text-success',
    },
    { label: 'Operational Alerts', value: '—', icon: AlertTriangle, color: 'text-error' },
    { label: 'Avg Adherence', value: '—', icon: TrendingUp, color: 'text-primary' },
    {
      label: 'Pending Onboarding',
      value: state.orgsLoading ? '—' : String(state.pendingOrganizationsCount),
      icon: Clock,
      color: 'text-warning',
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
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-12 gap-6 items-start">
        <div className="col-span-8">
          <Card variant="elevated">
            <CardHeader className="flex flex-col gap-3 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">Organizations</CardTitle>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="compact"
                    onClick={() => void state.loadOrganizations()}
                    disabled={state.orgsLoading}
                  >
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" aria-hidden />
                    Refresh
                  </Button>
                  <Button variant="primary" size="compact" onClick={() => setCreateOpen(true)}>
                    <Plus className="w-3.5 h-3.5 mr-1.5" aria-hidden />
                    Create Organization
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search
                    className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden
                  />
                  <Input
                    value={state.searchQuery}
                    onChange={(e) => state.setSearchQuery(e.target.value)}
                    placeholder="Search organization..."
                    className="pl-9 w-full"
                    aria-label="Search organization"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['all', 'active', 'pending', 'inactive'] as const).map((status) => (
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
              {state.orgsLoading ? (
                <LoadingState label="Loading organizations..." />
              ) : state.orgsError ? (
                <ErrorState
                  title="Unable to load organizations"
                  description={state.orgsError}
                  action={
                    <Button
                      variant="outline"
                      size="compact"
                      onClick={() => void state.loadOrganizations()}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : state.filteredTenants.length === 0 ? (
                <EmptyState
                  title="No organizations found"
                  description="Create a new organization or adjust your search and status filters."
                />
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-outline-variant">
                      {['ID', 'Organization Name', 'Region', 'Plan', 'Residents', 'Status'].map(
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
                    {state.filteredTenants.map((tenant) => (
                      <tr key={tenant.uuid}>
                        <td className="py-3 pr-4 font-mono text-xs text-on-surface-variant">
                          {tenant.id}
                        </td>
                        <td className="py-3 pr-4 font-medium text-on-surface">{tenant.name}</td>
                        <td className="py-3 pr-4 text-on-surface-variant">{tenant.region}</td>
                        <td className="py-3 pr-4">
                          <Badge variant="primary">{tenant.plan}</Badge>
                        </td>
                        <td className="py-3 pr-4 font-mono text-on-surface-variant">
                          {tenant.residents}
                        </td>
                        <td className="py-3">{renderOrgStatusBadge(tenant.status)}</td>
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
              <CardTitle className="text-base">Platform Monitoring</CardTitle>
              <Link
                href="/shells/platform/monitoring"
                className="text-xs font-medium text-primary hover:underline"
              >
                View all
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {state.monitoringMetrics.map((m) => (
                <div key={m.id} className="flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-on-surface">{m.label}</p>
                    <p className="text-on-surface-variant">{m.detail}</p>
                  </div>
                  <Badge variant="success">{m.value}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <CreateOrganizationDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreate={state.createOrganization}
      />
    </div>
  );
}
