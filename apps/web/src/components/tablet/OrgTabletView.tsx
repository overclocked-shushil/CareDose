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
import { Search } from 'lucide-react';

export function OrgTabletView({ state }: { state: OrgWorkspaceState }) {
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
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <Card variant="elevated">
          <CardContent className="py-4">
            <p className="text-2xl font-bold font-heading text-primary">
              {state.kpis?.totalResidents ?? state.filteredResidents.length}
            </p>
            <p className="text-xs font-medium text-on-surface mt-0.5">Active Residents</p>
          </CardContent>
        </Card>
        <Card variant="elevated">
          <CardContent className="py-4">
            <p className="text-2xl font-bold font-heading text-warning">
              {state.kpis?.lowStockAlerts ?? state.lowStockCount}
            </p>
            <p className="text-xs font-medium text-on-surface mt-0.5">Low Stock Alerts</p>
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

      <div className="grid grid-cols-2 gap-4">
        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="text-base">Residents</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {state.filteredResidents.length === 0 ? (
              <EmptyState
                title="No residents found"
                description="No active residents match the current search."
              />
            ) : (
              state.filteredResidents.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-2 py-2 border-b border-outline-variant/60 last:border-b-0"
                >
                  <div>
                    <p className="text-sm font-medium text-on-surface">{r.name}</p>
                    <p className="text-xs text-on-surface-variant">{r.room}</p>
                  </div>
                  <LocalizedStatusBadge status={r.status} />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card variant="tonal">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">Staff Shifts &amp; Inventory</CardTitle>
            <Link
              href="/shells/org/staff"
              className="text-xs font-medium text-primary hover:underline"
            >
              Manage
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {state.staffShifts.length === 0 ? (
              <p className="text-xs text-on-surface-variant">No active or upcoming shifts.</p>
            ) : (
              state.staffShifts.map((s) => (
                <div key={s.id} className="flex items-center justify-between text-xs">
                  <span className="font-medium text-on-surface">{s.role}</span>
                  <Badge variant={s.status === 'Active' ? 'success' : 'neutral'}>{s.status}</Badge>
                </div>
              ))
            )}
            <div className="pt-2 border-t border-outline-variant space-y-2">
              {state.inventory.length === 0 ? (
                <p className="text-xs text-on-surface-variant">No inventory items recorded.</p>
              ) : (
                state.inventory.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between text-xs">
                    <span className="text-on-surface">{inv.item}</span>
                    <Badge variant={inv.alertState === 'OK' ? 'success' : 'warning'}>
                      {inv.alertState}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <OrgHandoverSection />
    </div>
  );
}
