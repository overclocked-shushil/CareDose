'use client';

import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@caredose/ui';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { useOrgWorkspace } from '@/components/shared/useOrgWorkspace';
import type { OrgAlertCategory, OrgAlertItem } from '@/components/shared/workspace-data';
import { Bell, Clock, Info } from 'lucide-react';
import { useHandoverStore } from '@/components/shared/handover-store';

const ALERT_FILTERS: readonly ('all' | OrgAlertCategory)[] = [
  'all',
  'Reorder Needed',
  'Low Stock',
  'Unassigned Shift',
  'Overdue Round',
];

function AlertFilterBar({ mobile = false }: { mobile?: boolean }) {
  const state = useOrgWorkspace();
  return (
    <div
      className={
        mobile
          ? 'flex items-center gap-1.5 overflow-x-auto max-w-full pb-1'
          : 'flex flex-wrap items-center gap-1.5 min-w-0'
      }
    >
      {ALERT_FILTERS.map((cat) => (
        <Button
          key={cat}
          variant={state.alertCategoryFilter === cat ? 'primary' : 'outline'}
          size="compact"
          className="shrink-0"
          onClick={() => state.setAlertCategoryFilter(cat)}
        >
          {cat === 'all' ? 'All Alerts' : cat}
        </Button>
      ))}
    </div>
  );
}

function getAlertAccentClass(alert: OrgAlertItem): string {
  if (alert.severity === 'error' || alert.category === 'Overdue Round' || alert.category === 'Reorder Needed') {
    return 'border-l-4 border-l-error';
  }
  if (alert.category === 'Unassigned Shift') {
    return 'border-l-4 border-l-tertiary';
  }
  if (alert.severity === 'warning' || alert.category === 'Low Stock') {
    return 'border-l-4 border-l-warning';
  }
  return 'border-l-4 border-l-primary';
}

function OrgAlertCard({ alert }: { alert: OrgAlertItem }) {
  return (
    <Card
      variant="interactive"
      className={`rounded-lg transition-colors ${getAlertAccentClass(alert)}`}
    >
      <CardContent className="py-3.5 space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-sm text-on-surface leading-snug">{alert.title}</p>
            <p className="text-xs text-on-surface-variant mt-0.5">{alert.targetReference}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Badge variant={alert.severity}>{alert.category}</Badge>
            <Badge variant={alert.status === 'Follow-up Required' ? 'warning' : 'neutral'}>
              {alert.status}
            </Badge>
          </div>
        </div>
        <p className="text-xs text-on-surface leading-relaxed">{alert.detail}</p>
        <p className="text-xs font-mono text-on-surface-variant flex items-center gap-1.5 pt-0.5">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden />
          <span>{alert.timestamp}</span>
        </p>
      </CardContent>
    </Card>
  );
}

export function OrgAlertsView() {
  const state = useOrgWorkspace();
  const { alerts: handoverAlerts } = useHandoverStore();

  const handoverAlertItems: OrgAlertItem[] = handoverAlerts.map((a) => ({
    id: a.id,
    title: a.type === 'generation_failed' ? 'SLM Handover Generation Fallback' : 'Unacknowledged Handover (>30m)',
    category: a.type === 'generation_failed' ? 'Overdue Round' : 'Unassigned Shift',
    targetReference: 'Shift Handover',
    detail: a.message,
    severity: 'warning',
    status: 'Follow-up Required',
    timestamp: a.createdAt,
  }));

  const combinedAlerts = [...handoverAlertItems, ...state.filteredAlerts];

  const summaryCards = [
    { label: 'Total Open Alerts', value: state.orgAlerts.length, color: 'text-primary' },
    {
      label: 'Inventory Alerts',
      value: state.orgAlerts.filter(
        (a) => a.category === 'Low Stock' || a.category === 'Reorder Needed',
      ).length,
      color: 'text-warning',
    },
    {
      label: 'Shift Coverage Alerts',
      value: state.orgAlerts.filter((a) => a.category === 'Unassigned Shift').length,
      color: 'text-error',
    },
    {
      label: 'Round Follow-up Alerts',
      value: state.orgAlerts.filter((a) => a.category === 'Overdue Round').length,
      color: 'text-error',
    },
  ];

  const pageHeader = (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className="text-xl font-bold font-heading text-on-surface">Alerts</h2>
        <p className="text-sm text-on-surface-variant mt-0.5">
          Facility operational alerts for staffing, inventory, and administration rounds.
        </p>
      </div>
      <Badge variant="neutral">Sample Preview Data</Badge>
    </div>
  );

  const previewBanner = (
    <div className="flex items-start gap-2.5 p-3 rounded-md bg-surface-container border border-outline-variant text-xs text-on-surface-variant">
      <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden />
      <p>
        Alert resolution and escalation actions are displayed in preview mode only and do not
        persist to a backend service in this phase.
      </p>
    </div>
  );

  return (
    <DeviceAdaptiveSwitch
      mobile={() => (
        <div className="space-y-4">
          {pageHeader}
          {previewBanner}
          <div className="grid grid-cols-2 gap-2.5">
            {summaryCards.map((c) => (
              <Card key={c.label} variant="elevated">
                <CardContent className="py-2.5 text-center">
                  <p className={`text-lg font-bold font-heading ${c.color}`}>{c.value}</p>
                  <p className="text-[11px] text-on-surface-variant">{c.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <AlertFilterBar mobile />
          <div className="space-y-3">
            {combinedAlerts.map((alert) => (
              <OrgAlertCard key={alert.id} alert={alert} />
            ))}
          </div>
        </div>
      )}
      tablet={() => (
        <div className="space-y-5">
          {pageHeader}
          {previewBanner}
          <div className="grid grid-cols-4 gap-3">
            {summaryCards.map((c) => (
              <Card key={c.label} variant="elevated">
                <CardContent className="py-3 text-center">
                  <p className={`text-xl font-bold font-heading ${c.color}`}>{c.value}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">{c.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <AlertFilterBar />
          <div className="grid grid-cols-2 gap-4">
            {combinedAlerts.map((alert) => (
              <OrgAlertCard key={alert.id} alert={alert} />
            ))}
          </div>
        </div>
      )}
      desktop={() => (
        <div className="space-y-6">
          {pageHeader}
          {previewBanner}
          <div className="grid grid-cols-4 gap-4">
            {summaryCards.map((c) => (
              <Card key={c.label} variant="elevated">
                <CardContent className="pt-4 pb-3 flex items-center justify-between">
                  <div>
                    <p className={`text-2xl font-bold font-heading ${c.color}`}>{c.value}</p>
                    <p className="text-xs font-medium text-on-surface mt-0.5">{c.label}</p>
                  </div>
                  <Bell className="w-5 h-5 text-on-surface-variant" aria-hidden />
                </CardContent>
              </Card>
            ))}
          </div>

          <Card variant="elevated">
            <CardHeader className="flex flex-col gap-3 pb-3">
              <CardTitle className="text-base">
                Operational Alert Queue ({state.filteredAlerts.length})
              </CardTitle>
              <AlertFilterBar />
            </CardHeader>
            <CardContent className="space-y-3">
              {combinedAlerts.map((alert) => (
                <OrgAlertCard key={alert.id} alert={alert} />
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    />
  );
}
