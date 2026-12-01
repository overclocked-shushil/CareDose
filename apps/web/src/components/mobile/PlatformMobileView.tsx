'use client';

import { useTranslations } from 'next-intl';
import { Badge, Card, CardContent, InformationalNotice, Input } from '@caredose/ui';
import { MobileLayout, type NavItem } from '@/layouts/MobileLayout';
import type { usePlatformWorkspace } from '@/components/shared/usePlatformWorkspace';
import { Building2, Globe, Search, Settings, ShieldCheck } from 'lucide-react';

export function PlatformMobileView({ state }: { state: ReturnType<typeof usePlatformWorkspace> }) {
  const t = useTranslations('shells.platform');
  const tCommon = useTranslations('common');

  const navItems: NavItem[] = [
    { id: 'tenants', label: 'Tenants', icon: Building2 },
    { id: 'monitoring', label: 'Monitor', icon: Globe },
    { id: 'audit', label: 'Audit', icon: ShieldCheck },
    { id: 'config', label: 'Config', icon: Settings },
  ];

  return (
    <MobileLayout
      title={t('heading')}
      subtitle={`${t('adminRole')} · ${t('orgName')}`}
      navItems={navItems}
      activeNavId={state.activeSection}
      onNavChange={(id) => state.setActiveSection(id as typeof state.activeSection)}
      navAriaLabel="Super admin mobile navigation"
    >
      <InformationalNotice title={tCommon('safetyTitle')} description={tCommon('safetyBody')} />

      {state.activeSection === 'tenants' && (
        <div className="space-y-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden
            />
            <Input
              value={state.searchQuery}
              onChange={(e) => state.setSearchQuery(e.target.value)}
              placeholder="Search organization..."
              className="pl-9"
              aria-label="Search organization"
            />
          </div>

          {state.filteredTenants.map((tenant) => (
            <Card key={tenant.id} variant="elevated">
              <CardContent className="py-3 flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm text-on-surface">{tenant.name}</p>
                  <p className="text-xs text-on-surface-variant font-mono">
                    {tenant.id} · {tenant.region} · {tenant.plan}
                  </p>
                </div>
                <Badge variant={tenant.status === 'active' ? 'success' : 'warning'}>
                  {tenant.status === 'active' ? 'Active' : 'Pending'}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {state.activeSection === 'monitoring' && (
        <div className="space-y-3">
          {state.monitoringMetrics.map((m) => (
            <Card key={m.id} variant="tonal">
              <CardContent className="py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-on-surface">{m.label}</p>
                  <p className="text-xs text-on-surface-variant">{m.detail}</p>
                </div>
                <Badge variant="success">{m.value}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {state.activeSection === 'audit' && (
        <Card variant="tonal">
          <CardContent className="py-6 text-center space-y-2">
            <ShieldCheck className="w-8 h-8 text-on-surface-variant mx-auto" aria-hidden />
            <p className="text-sm text-on-surface-variant">
              Platform audit logs will appear here.
            </p>
          </CardContent>
        </Card>
      )}

      {state.activeSection === 'config' && (
        <Card variant="tonal">
          <CardContent className="py-6 text-center space-y-2">
            <Settings className="w-8 h-8 text-on-surface-variant mx-auto" aria-hidden />
            <p className="text-sm text-on-surface-variant">
              Platform configuration settings will appear here.
            </p>
          </CardContent>
        </Card>
      )}
    </MobileLayout>
  );
}
