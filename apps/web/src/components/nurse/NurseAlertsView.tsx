'use client';

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  LoadingState,
} from '@caredose/ui';
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { useNurseWorkspace } from '@/components/shared/useNurseWorkspace';
import type { NurseAlertCategory, NurseAlertItem } from '@/components/shared/workspace-data';
import { Bell, CheckCircle, Clock, Info } from 'lucide-react';

const ALERT_FILTERS: readonly { id: 'all' | NurseAlertCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'due', label: 'Due' },
  { id: 'missed', label: 'Missed' },
  { id: 'delayed', label: 'Delayed' },
  { id: 'refused', label: 'Refused' },
  { id: 'not_given', label: 'Not Given' },
];

function getAlertStateVariant(
  alertStatus: NurseAlertItem['alertStatus'],
): 'error' | 'warning' | 'primary' {
  if (alertStatus === 'Follow-up Required') return 'warning';
  if (alertStatus === 'Scheduled Reminder') return 'primary';
  return 'error';
}

function AlertFilterRow({
  activeFilter,
  onFilterChange,
  mobile = false,
}: {
  activeFilter: 'all' | NurseAlertCategory;
  onFilterChange: (val: 'all' | NurseAlertCategory) => void;
  mobile?: boolean;
}) {
  return (
    <div
      className={
        mobile
          ? 'flex items-center gap-1.5 overflow-x-auto max-w-full pb-1'
          : 'flex flex-wrap items-center gap-1.5 min-w-0'
      }
    >
      {ALERT_FILTERS.map((f) => (
        <Button
          key={f.id}
          variant={activeFilter === f.id ? 'primary' : 'outline'}
          size="compact"
          className="shrink-0"
          onClick={() => onFilterChange(f.id)}
        >
          {f.label}
        </Button>
      ))}
    </div>
  );
}

function AlertItemCard({
  alert,
  onRecordDose,
}: {
  alert: NurseAlertItem;
  onRecordDose: (doseId: string) => void;
}) {
  return (
    <Card variant={alert.category === 'overdue' ? 'featured' : 'elevated'}>
      <CardContent className="py-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-sm text-on-surface">{alert.title}</p>
            <p className="text-xs text-on-surface-variant mt-0.5">
              {alert.residentName} · <span className="font-mono">{alert.maskedHealthId}</span>
            </p>
            <p className="text-xs text-on-surface-variant">{alert.roomBed}</p>
          </div>
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <LocalizedStatusBadge status={alert.category} />
            <Badge variant={getAlertStateVariant(alert.alertStatus)}>{alert.alertStatus}</Badge>
          </div>
        </div>

        <p className="text-xs text-on-surface">{alert.medication}</p>
        <p className="text-xs text-on-surface-variant">{alert.note}</p>

        <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-on-surface-variant flex items-center gap-1 font-mono">
            <Clock className="w-3.5 h-3.5" aria-hidden />
            {alert.timestamp}
          </span>
          {alert.doseId && (alert.category === 'due' || alert.category === 'overdue') ? (
            <Button
              variant="primary"
              size="compact"
              onClick={() => onRecordDose(alert.doseId!)}
              leadingIcon={<CheckCircle className="w-3.5 h-3.5" />}
            >
              Record
            </Button>
          ) : (
            <Badge variant="neutral">Operational Alert</Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function NurseAlertsView() {
  const state = useNurseWorkspace();

  if (state.loading) {
    return <LoadingState label="Loading alerts..." />;
  }

  if (state.error) {
    return (
      <ErrorState
        title="Unable to load alerts"
        description={state.error}
        action={
          <Button variant="outline" size="compact" onClick={() => void state.refresh()}>
            Retry
          </Button>
        }
      />
    );
  }

  const previewBanner = (
    <div className="flex items-center justify-between gap-2.5 p-3 rounded-md bg-surface-container border border-outline-variant text-xs text-on-surface-variant">
      <div className="flex items-start gap-2.5">
        <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden />
        <p>
          Operational alerts and scheduled medication reminders for your organization.
        </p>
      </div>
      <Button variant="outline" size="compact" onClick={() => void state.refresh()}>
        Refresh
      </Button>
    </div>
  );

  const summaryMetrics = [
    {
      label: 'Overdue Alerts',
      count: state.alerts.filter((a) => a.category === 'overdue').length,
      color: 'text-error',
    },
    {
      label: 'Due Reminders',
      count: state.alerts.filter((a) => a.category === 'due').length,
      color: 'text-primary',
    },
    {
      label: 'Missed / Delayed',
      count: state.alerts.filter((a) => a.category === 'missed' || a.category === 'delayed')
        .length,
      color: 'text-warning',
    },
    {
      label: 'Refused / Not Given',
      count: state.alerts.filter((a) => a.category === 'refused' || a.category === 'not_given')
        .length,
      color: 'text-on-surface-variant',
    },
  ];

  return (
    <DeviceAdaptiveSwitch
      mobile={() => (
        <div className="space-y-4">
          {previewBanner}
          <div className="grid grid-cols-2 gap-2.5">
            {summaryMetrics.map((m) => (
              <Card key={m.label} variant="elevated">
                <CardContent className="py-2.5 text-center">
                  <p className={`text-lg font-bold font-heading ${m.color}`}>{m.count}</p>
                  <p className="text-[11px] text-on-surface-variant">{m.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <AlertFilterRow
            activeFilter={state.alertFilter}
            onFilterChange={state.setAlertFilter}
            mobile
          />
          <div className="space-y-3">
            {state.filteredAlerts.map((alert) => (
              <AlertItemCard
                key={alert.id}
                alert={alert}
                onRecordDose={state.handleRecord}
              />
            ))}
          </div>
        </div>
      )}
      tablet={() => (
        <div className="space-y-5">
          {previewBanner}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {summaryMetrics.map((m) => (
              <Card key={m.label} variant="elevated">
                <CardContent className="py-3 text-center">
                  <p className={`text-2xl font-bold font-heading ${m.color}`}>{m.count}</p>
                  <p className="text-xs text-on-surface-variant">{m.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <AlertFilterRow
            activeFilter={state.alertFilter}
            onFilterChange={state.setAlertFilter}
          />
          <div className="grid grid-cols-2 gap-4">
            {state.filteredAlerts.map((alert) => (
              <AlertItemCard
                key={alert.id}
                alert={alert}
                onRecordDose={state.handleRecord}
              />
            ))}
          </div>
        </div>
      )}
      desktop={() => (
        <div className="space-y-6">
          {previewBanner}
          <div className="grid grid-cols-4 gap-4">
            {summaryMetrics.map((m) => (
              <Card key={m.label} variant="elevated">
                <CardContent className="pt-4 pb-3 flex items-center justify-between">
                  <div>
                    <p className={`text-2xl font-bold font-heading ${m.color}`}>{m.count}</p>
                    <p className="text-xs font-medium text-on-surface mt-0.5">{m.label}</p>
                  </div>
                  <Bell className="w-5 h-5 text-on-surface-variant" aria-hidden />
                </CardContent>
              </Card>
            ))}
          </div>

          <Card variant="elevated">
            <CardHeader className="flex flex-col gap-3 pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">
                  Alert &amp; Follow-up Queue ({state.filteredAlerts.length})
                </CardTitle>
                <Badge variant="neutral">Preview Mode</Badge>
              </div>
              <AlertFilterRow
                activeFilter={state.alertFilter}
                onFilterChange={state.setAlertFilter}
              />
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-outline-variant">
                      {[
                        'Alert',
                        'Resident Reference',
                        'Medication',
                        'Timestamp',
                        'Category',
                        'Alert Status',
                        'Action',
                      ].map((h) => (
                        <th
                          key={h}
                          className="text-left text-xs font-medium text-on-surface-variant pb-2 pr-4"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/50">
                    {state.filteredAlerts.map((alert) => (
                      <tr key={alert.id}>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-on-surface">{alert.title}</p>
                          <p className="text-xs text-on-surface-variant">{alert.note}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-on-surface">{alert.residentName}</p>
                          <p className="text-xs text-on-surface-variant">
                            {alert.roomBed} ·{' '}
                            <span className="font-mono">{alert.maskedHealthId}</span>
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-on-surface-variant">{alert.medication}</td>
                        <td className="py-3 pr-4 font-mono text-xs text-on-surface-variant">
                          {alert.timestamp}
                        </td>
                        <td className="py-3 pr-4">
                          <LocalizedStatusBadge status={alert.category} />
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant={getAlertStateVariant(alert.alertStatus)}>
                            {alert.alertStatus}
                          </Badge>
                        </td>
                        <td className="py-3">
                          {alert.doseId &&
                          (alert.category === 'due' || alert.category === 'overdue') ? (
                            <Button
                              variant="primary"
                              size="compact"
                              onClick={() => state.handleRecord(alert.doseId!)}
                              leadingIcon={<CheckCircle className="w-3.5 h-3.5" />}
                            >
                              Record
                            </Button>
                          ) : (
                            <span className="text-xs text-on-surface-variant">Preview only</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    />
  );
}
