'use client';

import { useTranslations } from 'next-intl';
import { Badge, Card, CardContent, InformationalNotice, Input } from '@caredose/ui';
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import { MobileLayout, type NavItem } from '@/layouts/MobileLayout';
import type { useOrgWorkspace } from '@/components/shared/useOrgWorkspace';
import { Bell, Home, Package, Search, Users } from 'lucide-react';

export function OrgMobileView({ state }: { state: ReturnType<typeof useOrgWorkspace> }) {
  const t = useTranslations('shells.org');
  const tCommon = useTranslations('common');

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Facility', icon: Home },
    { id: 'staff', label: 'Shifts', icon: Users },
    { id: 'inventory', label: 'Inventory', icon: Package },
    { id: 'alerts', label: 'Alerts', icon: Bell, badgeCount: state.lowStockCount },
  ];

  return (
    <MobileLayout
      title={t('orgName')}
      subtitle={`${t('adminRole')} · ${t('heading')}`}
      navItems={navItems}
      activeNavId={state.activeSection}
      onNavChange={(id) => state.setActiveSection(id as typeof state.activeSection)}
      navAriaLabel="Organization admin mobile navigation"
    >
      <InformationalNotice title={tCommon('safetyTitle')} description={tCommon('safetyBody')} />

      {state.activeSection === 'overview' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Card variant="elevated">
              <CardContent className="py-3">
                <p className="text-xl font-bold font-heading text-primary">4</p>
                <p className="text-xs text-on-surface-variant">Residents Listed</p>
              </CardContent>
            </Card>
            <Card variant="elevated">
              <CardContent className="py-3">
                <p className="text-xl font-bold font-heading text-warning">{state.lowStockCount}</p>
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
              className="pl-9"
              aria-label="Search resident or room"
            />
          </div>

          {state.filteredResidents.map((r) => (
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
          ))}
        </div>
      )}

      {state.activeSection === 'staff' && (
        <div className="space-y-3">
          {state.staffShifts.map((s) => (
            <Card key={s.id} variant="tonal">
              <CardContent className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-sm text-on-surface">{s.role}</p>
                  <p className="text-xs text-on-surface-variant">
                    {s.assignedUnit} · {s.shift}
                  </p>
                </div>
                <Badge variant={s.status === 'Active' ? 'success' : 'neutral'}>{s.status}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {state.activeSection === 'inventory' && (
        <div className="space-y-3">
          {state.inventory.map((inv) => (
            <Card key={inv.id} variant="elevated">
              <CardContent className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-sm text-on-surface">{inv.item}</p>
                  <p className="text-xs text-on-surface-variant">{inv.stockLevel}</p>
                </div>
                <Badge variant={inv.alertState === 'OK' ? 'success' : 'warning'}>
                  {inv.alertState}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {state.activeSection === 'alerts' && (
        <div className="space-y-3">
          {state.inventory
            .filter((i) => i.alertState !== 'OK')
            .map((inv) => (
              <Card key={inv.id} variant="featured">
                <CardContent className="py-3">
                  <p className="font-semibold text-sm text-on-primary-container">{inv.item}</p>
                  <p className="text-xs text-on-primary-container/80">
                    Inventory status: {inv.alertState}
                  </p>
                </CardContent>
              </Card>
            ))}
        </div>
      )}
    </MobileLayout>
  );
}
