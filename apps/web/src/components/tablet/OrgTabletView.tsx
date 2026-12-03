'use client';

import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
} from '@caredose/ui';
<<<<<<< HEAD
import { Link } from '@/i18n/routing';
import type { OrgWorkspaceState } from '@/components/shared/useOrgWorkspace';
import { Search } from 'lucide-react';
=======
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import { TabletLayout } from '@/layouts/TabletLayout';
import type { NavItem } from '@/layouts/MobileLayout';
import type { useOrgWorkspace } from '@/components/shared/useOrgWorkspace';
import { Bell, Home, Package, Search, Users } from 'lucide-react';

export function OrgTabletView({ state }: { state: ReturnType<typeof useOrgWorkspace> }) {
  const t = useTranslations('shells.org');
  const tCommon = useTranslations('common');

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Facility Overview', icon: Home },
    { id: 'staff', label: 'Staff & Shifts', icon: Users },
    { id: 'inventory', label: 'Inventory', icon: Package },
    { id: 'alerts', label: 'Alerts', icon: Bell, badgeCount: state.lowStockCount },
  ];
>>>>>>> 77f0388297a962ad767181a2f26d5ed23b3b12e3

export function OrgTabletView({ state }: { state: OrgWorkspaceState }) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <Card variant="elevated">
          <CardContent className="py-4">
            <p className="text-2xl font-bold font-heading text-primary">
              {state.filteredResidents.length}
            </p>
            <p className="text-xs font-medium text-on-surface mt-0.5">Active Residents</p>
          </CardContent>
        </Card>
        <Card variant="elevated">
          <CardContent className="py-4">
            <p className="text-2xl font-bold font-heading text-warning">{state.lowStockCount}</p>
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
            {state.filteredResidents.map((r) => (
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
            ))}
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
            {state.staffShifts.map((s) => (
              <div key={s.id} className="flex items-center justify-between text-xs">
                <span className="font-medium text-on-surface">{s.role}</span>
                <Badge variant={s.status === 'Active' ? 'success' : 'neutral'}>{s.status}</Badge>
              </div>
            ))}
            <div className="pt-2 border-t border-outline-variant space-y-2">
              {state.inventory.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between text-xs">
                  <span className="text-on-surface">{inv.item}</span>
                  <Badge variant={inv.alertState === 'OK' ? 'success' : 'warning'}>
                    {inv.alertState}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
