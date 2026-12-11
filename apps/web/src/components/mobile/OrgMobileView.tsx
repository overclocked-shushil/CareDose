'use client';

import { Button, Card, CardContent, EmptyState, ErrorState, Input, LoadingState } from '@caredose/ui';
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import type { OrgWorkspaceState } from '@/components/shared/useOrgWorkspace';
import { Search } from 'lucide-react';
import { OrgHandoverSection } from '@/components/org/OrgHandoverSection';

export function OrgMobileView({ state }: { state: OrgWorkspaceState }) {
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

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Card variant="elevated">
          <CardContent className="py-3">
            <p className="text-xl font-bold font-heading text-primary">
              {state.kpis?.totalResidents ?? state.filteredResidents.length}
            </p>
            <p className="text-xs text-on-surface-variant">Residents Listed</p>
          </CardContent>
        </Card>
        <Card variant="elevated">
          <CardContent className="py-3">
            <p className="text-xl font-bold font-heading text-warning">
              {state.kpis?.lowStockAlerts ?? state.lowStockCount}
            </p>
            <p className="text-xs text-on-surface-variant">Inventory Alerts</p>
          </CardContent>
        </Card>
      </div>

      <div className="relative">
        <Search
          className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
          aria-hidden
        />
        <Input
          value={state.searchQuery}
          onChange={(e) => state.setSearchQuery(e.target.value)}
          placeholder="Search resident or room..."
          className="pl-9 w-full"
          aria-label="Search resident or room"
        />
      </div>

      {state.filteredResidents.length === 0 ? (
        <EmptyState
          title="No residents found"
          description="No active residents match the current search."
        />
      ) : (
        state.filteredResidents.map((r) => (
          <Card key={r.id} variant="elevated">
            <CardContent className="py-3 flex items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-sm text-on-surface">{r.name}</p>
                <p className="text-xs text-on-surface-variant">
                  {r.room} · {r.lastCheck}
                </p>
              </div>
              <LocalizedStatusBadge status={r.status} />
            </CardContent>
          </Card>
        ))
      )}

      <OrgHandoverSection />
    </div>
  );
}
