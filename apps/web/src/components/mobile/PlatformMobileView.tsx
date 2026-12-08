'use client';

import { useState } from 'react';
import { Badge, Button, Card, CardContent, Input } from '@caredose/ui';
import type { PlatformWorkspaceState } from '@/components/shared/usePlatformWorkspace';
import { CreateOrganizationDialog } from '@/components/platform/CreateOrganizationDialog';
import { Plus, Search } from 'lucide-react';

export function PlatformMobileView({ state }: { state: PlatformWorkspaceState }) {
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="relative flex-1">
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
        <Button variant="primary" size="compact" onClick={() => setCreateOpen(true)}>
          <Plus className="w-3.5 h-3.5 mr-1" aria-hidden />
          Create
        </Button>
      </div>

      {state.filteredTenants.map((tenant) => (
        <Card key={tenant.uuid} variant="elevated">
          <CardContent className="py-3 flex items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-sm text-on-surface">{tenant.name}</p>
              <p className="text-xs text-on-surface-variant font-mono">
                {tenant.id} · {tenant.region} · {tenant.plan}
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
          </CardContent>
        </Card>
      ))}

      <CreateOrganizationDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreate={state.createOrganization}
      />
    </div>
  );
}
