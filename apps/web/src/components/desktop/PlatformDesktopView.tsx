'use client';

import { useTranslations } from 'next-intl';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InformationalNotice,
  Input,
} from '@caredose/ui';
import { DesktopLayout } from '@/layouts/DesktopLayout';
import type { NavItem } from '@/layouts/MobileLayout';
import type { usePlatformWorkspace } from '@/components/shared/usePlatformWorkspace';
import {
  AlertTriangle,
  Building2,
  CheckCircle,
  Clock,
  Globe,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';

const PLATFORM_KPI = [
  { label: 'Total Organizations', value: '—', icon: Building2, color: 'text-primary' },
  { label: 'Total Residents', value: '—', icon: Users, color: 'text-secondary' },
  { label: 'Active Organizations', value: '—', icon: CheckCircle, color: 'text-success' },
  { label: 'Operational Alerts', value: '—', icon: AlertTriangle, color: 'text-error' },
  { label: 'Avg Adherence', value: '—', icon: TrendingUp, color: 'text-primary' },
  { label: 'Pending Onboarding', value: '—', icon: Clock, color: 'text-warning' },
];

export function PlatformDesktopView({ state }: { state: ReturnType<typeof usePlatformWorkspace> }) {
  const t = useTranslations('shells.platform');
  const tCommon = useTranslations('common');

  const navItems: NavItem[] = [
    { id: 'tenants', label: 'Organizations', icon: Building2 },
    { id: 'monitoring', label: 'Platform Monitoring', icon: Globe },
    { id: 'audit', label: 'Audit Log', icon: ShieldCheck },
    { id: 'config', label: 'Platform Config', icon: Settings },
  ];

  return (
    <DesktopLayout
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
      navAriaLabel="Super admin desktop navigation"
    >
      <InformationalNotice title={tCommon('safetyTitle')} description={tCommon('safetyBody')} />

      <div className="grid grid-cols-6 gap-4">
        {PLATFORM_KPI.map((kpi) => {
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
            <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
              <CardTitle className="text-base">Organizations</CardTitle>
              <div className="flex items-center gap-2">
                <div className="relative w-56">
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
                {(['all', 'active', 'pending'] as const).map((status) => (
                  <Button
                    key={status}
                    variant={state.statusFilter === status ? 'primary' : 'outline'}
                    size="compact"
                    onClick={() => state.setStatusFilter(status)}
                  >
                    {status === 'all' ? 'All' : status}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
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
                    <tr key={tenant.id}>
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
                      <td className="py-3">
                        <Badge variant={tenant.status === 'active' ? 'success' : 'warning'}>
                          {tenant.status === 'active' ? 'Active' : 'Pending'}
                        </Badge>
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
            <CardHeader>
              <CardTitle className="text-base">Platform Monitoring</CardTitle>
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
    </DesktopLayout>
  );
}
