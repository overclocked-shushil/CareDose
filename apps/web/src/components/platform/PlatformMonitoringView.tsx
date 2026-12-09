'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
} from '@caredose/ui';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { usePlatformWorkspace } from '@/components/shared/usePlatformWorkspace';
import type {
  PlatformServiceCategory,
  PlatformServiceItem,
  PlatformServiceStatus,
} from '@/components/shared/workspace-data';
import { Activity, Bell, Clock, Cpu, Eye, RefreshCw, Search, Server } from 'lucide-react';
import { PlatformSlmMonitoringCard } from '@/components/platform/PlatformSlmSection';
import { PlatformOtpDeliveryTestCard } from '@/components/platform/PlatformOtpDeliveryTestCard';

function getServiceBadgeVariant(
  status: PlatformServiceStatus,
): 'success' | 'warning' | 'error' | 'neutral' {
  if (status === 'Operational') return 'success';
  if (status === 'Degraded') return 'warning';
  if (status === 'Unavailable') return 'error';
  return 'neutral';
}

function MonitoringFilters({ mobile = false }: { mobile?: boolean }) {
  const t = useTranslations('shells.platform.monitoring');
  const state = usePlatformWorkspace();

  const statusOptions: readonly { id: 'all' | PlatformServiceStatus; label: string }[] = [
    { id: 'all', label: t('allServices') },
    { id: 'Operational', label: t('operational') },
    { id: 'Degraded', label: t('degraded') },
    { id: 'Unavailable', label: t('unavailable') },
  ];

  const categoryOptions: readonly ('all' | PlatformServiceCategory)[] = [
    'all',
    'Core Infrastructure',
    'Background Jobs',
    'Messaging Providers',
  ];

  return (
    <div className="space-y-2.5">
      <div
        className={
          mobile
            ? 'space-y-2.5'
            : 'flex flex-wrap items-center justify-between gap-3 min-w-0'
        }
      >
        <div className={mobile ? 'relative' : 'relative flex-1 min-w-[200px] max-w-sm'}>
          <Search
            className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden
          />
          <Input
            value={state.monitoringSearch}
            onChange={(e) => state.setMonitoringSearch(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="pl-9 w-full"
            aria-label={t('searchPlaceholder')}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={state.monitoringCategoryFilter}
            onChange={(e) =>
              state.setMonitoringCategoryFilter(
                e.target.value as 'all' | PlatformServiceCategory,
              )
            }
            aria-label="Service category filter"
            className="min-h-[40px] px-3 rounded-md border border-outline bg-surface text-xs text-on-surface"
          >
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'all' ? 'All Categories' : cat}
              </option>
            ))}
          </select>
          <Input
            type="date"
            value={state.monitoringDateFilter}
            onChange={(e) => state.setMonitoringDateFilter(e.target.value)}
            aria-label="Monitoring date filter"
            className="w-auto min-h-[40px] text-xs"
          />
        </div>
      </div>

      <div
        className={
          mobile
            ? 'flex items-center gap-1.5 overflow-x-auto max-w-full pb-1'
            : 'flex flex-wrap items-center gap-1.5 min-w-0'
        }
      >
        {statusOptions.map((opt) => (
          <Button
            key={opt.id}
            variant={state.monitoringStatusFilter === opt.id ? 'primary' : 'outline'}
            size="compact"
            className="shrink-0"
            onClick={() => state.setMonitoringStatusFilter(opt.id)}
          >
            {opt.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function PlatformMonitoringView() {
  const t = useTranslations('shells.platform.monitoring');
  const state = usePlatformWorkspace();
  const [selectedService, setSelectedService] = useState<PlatformServiceItem | null>(null);

  const findSvcStatus = (id: string): PlatformServiceStatus =>
    state.services.find((s) => s.id === id)?.status ?? 'Unknown';

  const summaryCards = [
    { label: 'API Availability', status: findSvcStatus('svc-api') },
    { label: 'Database Connectivity', status: findSvcStatus('svc-pg') },
    { label: 'Redis Connectivity', status: findSvcStatus('svc-redis') },
    { label: 'Background Worker', status: findSvcStatus('svc-worker') },
    { label: 'Notification Service', status: findSvcStatus('svc-sms') },
    {
      label: 'Active Organizations',
      status: `${state.activeOrganizationsCount} (Sample)` as string,
      isCount: true,
    },
  ];

  const pageHeader = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-bold font-heading text-on-surface">{t('title')}</h2>
          <Badge variant="warning">{t('previewBadge')}</Badge>
        </div>
        <p className="text-sm text-on-surface-variant">{t('subtitle')}</p>
        <p className="text-xs font-mono text-on-surface-variant flex items-center gap-2">
          <Clock className="w-3.5 h-3.5" aria-hidden />
          <span>
            {t('lastUpdated')}: {state.monitoringLastRefreshed} · {t('statusHealthy')}
          </span>
        </p>
      </div>
      <Button
        variant="outline"
        size="compact"
        onClick={state.refreshMonitoringPreview}
        leadingIcon={<RefreshCw className="w-4 h-4" />}
      >
        {t('refresh')}
      </Button>
    </div>
  );

  const jobQueueSection = (
    <Card variant="elevated">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Cpu className="w-4 h-4 text-primary" aria-hidden />
          {t('jobQueueTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-outline-variant">
                {[
                  'Job Category',
                  'Waiting',
                  'Active',
                  'Completed',
                  'Failed',
                  'Retries',
                  'Dead-Letter',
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
              {state.jobQueues.map((q) => (
                <tr key={q.id}>
                  <td className="py-2.5 pr-4 font-medium text-on-surface">{q.category}</td>
                  <td className="py-2.5 pr-4 font-mono text-on-surface-variant">{q.waiting}</td>
                  <td className="py-2.5 pr-4 font-mono text-on-surface-variant">{q.active}</td>
                  <td className="py-2.5 pr-4 font-mono text-on-surface-variant">{q.completed}</td>
                  <td className="py-2.5 pr-4 font-mono text-error">{q.failed}</td>
                  <td className="py-2.5 pr-4 font-mono text-on-surface-variant">{q.retryCount}</td>
                  <td className="py-2.5 font-mono text-on-surface-variant">{q.deadLetterCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );

  const notificationSection = (
    <Card variant="tonal">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Bell className="w-4 h-4 text-primary" aria-hidden />
          {t('notificationTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {state.notificationServices.map((ns) => (
          <div
            key={ns.id}
            className="p-3 rounded-md bg-surface border border-outline-variant/70 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-on-surface">{ns.channel}</p>
              <Badge variant={getServiceBadgeVariant(ns.connectionStatus)}>
                {ns.connectionStatus}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-on-surface-variant font-mono">
              <span>Pending: {ns.pendingCount}</span>
              <span>Failed: {ns.failedCount}</span>
              <span>Last attempt: {ns.lastAttempt}</span>
            </div>
            <p className="text-xs text-on-surface-variant">{ns.deliveryStatus}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );

  const serviceDetailDialog = (
    <Dialog open={!!selectedService} onOpenChange={(open) => !open && setSelectedService(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{selectedService?.service}</DialogTitle>
          <DialogDescription>{selectedService?.description}</DialogDescription>
        </DialogHeader>
        {selectedService && (
          <div className="space-y-3 text-sm mt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-on-surface-variant">{selectedService.category}</span>
              <Badge variant={getServiceBadgeVariant(selectedService.status)}>
                {selectedService.status}
              </Badge>
            </div>
            <div className="p-3 rounded-md bg-surface-container text-xs space-y-1.5">
              <p>
                <strong className="text-on-surface">Last Checked:</strong>{' '}
                <span className="font-mono text-on-surface-variant">
                  {selectedService.lastChecked}
                </span>
              </p>
              <p>
                <strong className="text-on-surface">Last Successful Check:</strong>{' '}
                <span className="font-mono text-on-surface-variant">
                  {selectedService.lastSuccessfulCheck}
                </span>
              </p>
              <p className="text-on-surface-variant pt-1">{selectedService.detailSummary}</p>
            </div>
            <div className="flex justify-end pt-1">
              <Button variant="outline" size="compact" onClick={() => setSelectedService(null)}>
                {t('close')}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      <DeviceAdaptiveSwitch
        mobile={() => (
          <div className="space-y-4">
            {pageHeader}
            <div className="grid grid-cols-2 gap-2.5">
              {summaryCards.map((c) => (
                <Card key={c.label} variant="elevated">
                  <CardContent className="py-3 space-y-1">
                    <p className="text-[11px] font-medium text-on-surface-variant">{c.label}</p>
                    {c.isCount ? (
                      <p className="text-sm font-bold font-heading text-primary">{c.status}</p>
                    ) : (
                      <Badge variant={getServiceBadgeVariant(c.status as PlatformServiceStatus)}>
                        {c.status}
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
            <MonitoringFilters mobile />
            <div className="space-y-3">
              {state.filteredServices.map((svc) => (
                <Card key={svc.id} variant="elevated">
                  <CardContent className="py-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm text-on-surface">{svc.service}</p>
                        <p className="text-xs text-on-surface-variant">{svc.description}</p>
                      </div>
                      <Badge variant={getServiceBadgeVariant(svc.status)}>{svc.status}</Badge>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-on-surface-variant">
                        {svc.lastChecked}
                      </span>
                      <Button
                        variant="outline"
                        size="compact"
                        onClick={() => setSelectedService(svc)}
                      >
                        {t('details')}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            <PlatformSlmMonitoringCard />
            {jobQueueSection}
            {notificationSection}
            <PlatformOtpDeliveryTestCard />
          </div>
        )}
        tablet={() => (
          <div className="space-y-5">
            {pageHeader}
            <div className="grid grid-cols-3 gap-3">
              {summaryCards.map((c) => (
                <Card key={c.label} variant="elevated">
                  <CardContent className="py-3 space-y-1.5">
                    <p className="text-xs font-medium text-on-surface-variant">{c.label}</p>
                    {c.isCount ? (
                      <p className="text-base font-bold font-heading text-primary">{c.status}</p>
                    ) : (
                      <Badge variant={getServiceBadgeVariant(c.status as PlatformServiceStatus)}>
                        {c.status}
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
            <MonitoringFilters />
            <div className="grid grid-cols-2 gap-4">
              {state.filteredServices.map((svc) => (
                <Card key={svc.id} variant="elevated">
                  <CardContent className="py-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm text-on-surface">{svc.service}</p>
                        <p className="text-xs text-on-surface-variant">{svc.description}</p>
                      </div>
                      <Badge variant={getServiceBadgeVariant(svc.status)}>{svc.status}</Badge>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs font-mono text-on-surface-variant">
                        {svc.lastChecked}
                      </span>
                      <Button
                        variant="outline"
                        size="compact"
                        onClick={() => setSelectedService(svc)}
                      >
                        {t('details')}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            <PlatformSlmMonitoringCard />
            {jobQueueSection}
            {notificationSection}
            <PlatformOtpDeliveryTestCard />
          </div>
        )}
        desktop={() => (
          <div className="space-y-6">
            {pageHeader}
            <div className="grid grid-cols-6 gap-4">
              {summaryCards.map((c) => (
                <Card key={c.label} variant="elevated">
                  <CardContent className="pt-4 pb-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Activity className="w-4 h-4 text-primary" aria-hidden />
                    </div>
                    <p className="text-xs font-medium text-on-surface">{c.label}</p>
                    {c.isCount ? (
                      <p className="text-base font-bold font-heading text-primary">{c.status}</p>
                    ) : (
                      <Badge variant={getServiceBadgeVariant(c.status as PlatformServiceStatus)}>
                        {c.status}
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card variant="elevated">
              <CardHeader className="flex flex-col gap-3 pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Server className="w-4 h-4 text-primary" aria-hidden />
                  {t('serviceStatusTitle')} ({state.filteredServices.length})
                </CardTitle>
                <MonitoringFilters />
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-outline-variant">
                        {['Service', 'Description', 'Status', 'Last Checked', 'Action'].map((h) => (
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
                      {state.filteredServices.map((svc) => (
                        <tr key={svc.id}>
                          <td className="py-3 pr-4 font-medium text-on-surface">{svc.service}</td>
                          <td className="py-3 pr-4 text-on-surface-variant">{svc.description}</td>
                          <td className="py-3 pr-4">
                            <Badge variant={getServiceBadgeVariant(svc.status)}>
                              {svc.status}
                            </Badge>
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs text-on-surface-variant">
                            {svc.lastChecked}
                          </td>
                          <td className="py-3">
                            <Button
                              variant="outline"
                              size="compact"
                              onClick={() => setSelectedService(svc)}
                              leadingIcon={<Eye className="w-3.5 h-3.5" />}
                            >
                              {t('details')}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            <PlatformSlmMonitoringCard />

            <div className="grid grid-cols-12 gap-6 items-start">
              <div className="col-span-12 xl:col-span-8 min-w-0">{jobQueueSection}</div>
              <div className="col-span-12 xl:col-span-4 min-w-0 space-y-4">
                {notificationSection}
                <PlatformOtpDeliveryTestCard />
              </div>
            </div>
          </div>
        )}
      />
      {serviceDetailDialog}
    </>
  );
}
