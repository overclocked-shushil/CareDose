'use client';

import { useState } from 'react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@caredose/ui';
import { Link } from '@/i18n/routing';
import type { PlatformWorkspaceState } from '@/components/shared/usePlatformWorkspace';
import { CreateOrganizationDialog } from '@/components/platform/CreateOrganizationDialog';
import { Plus, Search } from 'lucide-react';

export function PlatformTabletView({ state }: { state: PlatformWorkspaceState }) {
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden
          />
          <Input
            value={state.searchQuery}
            onChange={(e) => state.setSearchQuery(e.target.value)}
            placeholder="Search organizations..."
            className="pl-9 w-full"
            aria-label="Search organizations"
          />
        </div>
        <Button variant="primary" size="compact" onClick={() => setCreateOpen(true)}>
          <Plus className="w-3.5 h-3.5 mr-1.5" aria-hidden />
          Create Organization
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="text-base">Organizations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {state.filteredTenants.map((tenant) => (
              <div
                key={tenant.uuid}
                className="flex items-center justify-between gap-2 py-2 border-b border-outline-variant/60 last:border-b-0"
              >
                <div>
                  <p className="text-sm font-medium text-on-surface">{tenant.name}</p>
                  <p className="text-xs text-on-surface-variant font-mono">
                    {tenant.id} · {tenant.plan}
                  </p>
                </div>
                <Badge
                  variant={
                    tenant.status === 'active'
                      ? 'success'
                      : tenant.status === 'pending'
                        ? 'warning'
                        : 'outline'
                  }
                >
                  {tenant.status === 'active'
                    ? 'Active'
                    : tenant.status === 'pending'
                      ? 'Pending'
                      : 'Inactive'}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card variant="tonal">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">Platform Monitoring</CardTitle>
            <Link
              href="/shells/platform/monitoring"
              className="text-xs font-medium text-primary hover:underline"
            >
              Details
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {state.monitoringMetrics.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between py-2 border-b border-outline-variant/60 last:border-b-0"
              >
                <div>
                  <p className="text-sm font-medium text-on-surface">{m.label}</p>
                  <p className="text-xs text-on-surface-variant">{m.detail}</p>
                </div>
                <Badge variant="success">{m.value}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <CreateOrganizationDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreate={state.createOrganization}
      />
    </div>
  );
}
