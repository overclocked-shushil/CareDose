'use client';

import { useTranslations } from 'next-intl';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InformationalNotice,
  Input,
} from '@caredose/ui';
import { TabletLayout } from '@/layouts/TabletLayout';
import type { NavItem } from '@/layouts/MobileLayout';
import type { usePlatformWorkspace } from '@/components/shared/usePlatformWorkspace';
import { Building2, Globe, Search, Settings, ShieldCheck } from 'lucide-react';

export function PlatformTabletView({ state }: { state: ReturnType<typeof usePlatformWorkspace> }) {
  const t = useTranslations('shells.platform');
  const tCommon = useTranslations('common');

  const navItems: NavItem[] = [
    { id: 'tenants', label: 'Organizations', icon: Building2 },
    { id: 'monitoring', label: 'Monitoring', icon: Globe },
    { id: 'audit', label: 'Audit Log', icon: ShieldCheck },
    { id: 'config', label: 'Platform Config', icon: Settings },
  ];

  return (
    <TabletLayout
      brandName={tCommon('brandName')}
      workspaceName={t('orgName')}
      roleLabel={t('adminRole')}
      roleBadgeVariant="error"
      title={t('heading')}
      subtitle={t('subtitle')}
      footerPrimary={t('adminName')}
      footerSecondary={t('orgName')}
      navItems={navItems}
      activeNavId={state.activeSection}
      onNavChange={(id) => state.setActiveSection(id as typeof state.activeSection)}
      navAriaLabel="Super admin tablet navigation"
    >
      <InformationalNotice title={tCommon('safetyTitle')} description={tCommon('safetyBody')} />

      <div className="relative">
        <Search
          className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
          aria-hidden
        />
        <Input
          value={state.searchQuery}
          onChange={(e) => state.setSearchQuery(e.target.value)}
          placeholder="Search organizations..."
          className="pl-9"
          aria-label="Search organizations"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="text-base">Organizations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {state.filteredTenants.map((tenant) => (
              <div
                key={tenant.id}
                className="flex items-center justify-between gap-2 py-2 border-b border-outline-variant/60 last:border-b-0"
              >
                <div>
                  <p className="text-sm font-medium text-on-surface">{tenant.name}</p>
                  <p className="text-xs text-on-surface-variant font-mono">
                    {tenant.id} · {tenant.plan}
                  </p>
                </div>
                <Badge variant={tenant.status === 'active' ? 'success' : 'warning'}>
                  {tenant.status === 'active' ? 'Active' : 'Pending'}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card variant="tonal">
          <CardHeader>
            <CardTitle className="text-base">Platform Monitoring</CardTitle>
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
    </TabletLayout>
  );
}
