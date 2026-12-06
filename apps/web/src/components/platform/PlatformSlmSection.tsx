'use client';

import { useTranslations } from 'next-intl';
import { Badge, Card, CardContent, CardHeader, CardTitle, Checkbox } from '@caredose/ui';
import { handoverStore, useHandoverStore } from '@/components/shared/handover-store';
import { Activity, ShieldAlert } from 'lucide-react';

export function PlatformSlmMonitoringCard() {
  const t = useTranslations('handover');
  const { metrics, globalSlmEnabled } = useHandoverStore();

  return (
    <Card variant="elevated" data-testid="platform-slm-monitoring">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary" aria-hidden />
            {t('platformMonitoringTitle')}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant={metrics.serviceStatus === 'healthy' ? 'success' : 'warning'}>
              {metrics.serviceStatus}
            </Badge>
            <Badge variant={metrics.circuitState === 'closed' ? 'neutral' : 'error'}>
              breaker: {metrics.circuitState}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
          <div className="p-3 rounded-md bg-surface-container-low border border-outline-variant">
            <p className="text-lg font-bold font-heading text-on-surface">{metrics.requestCount}</p>
            <p className="text-xs text-on-surface-variant">Requests</p>
          </div>
          <div className="p-3 rounded-md bg-surface-container-low border border-outline-variant">
            <p className="text-lg font-bold font-heading text-on-surface">
              {(metrics.fallbackRate * 100).toFixed(1)}%
            </p>
            <p className="text-xs text-on-surface-variant">Fallback rate</p>
          </div>
          <div className="p-3 rounded-md bg-surface-container-low border border-outline-variant">
            <p className="text-lg font-bold font-heading text-on-surface">
              {metrics.p50LatencyMs} ms
            </p>
            <p className="text-xs text-on-surface-variant">p50 latency</p>
          </div>
          <div className="p-3 rounded-md bg-surface-container-low border border-outline-variant">
            <p className="text-lg font-bold font-heading text-on-surface">
              {metrics.p95LatencyMs} ms
            </p>
            <p className="text-xs text-on-surface-variant">p95 latency</p>
          </div>
          <div className="p-3 rounded-md bg-surface-container-low border border-outline-variant">
            <p className="text-lg font-bold font-heading text-on-surface">
              {globalSlmEnabled ? 'ON' : 'OFF'}
            </p>
            <p className="text-xs text-on-surface-variant">slm.enabled</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function PlatformSlmConfigCard() {
  const t = useTranslations('handover');
  const { globalSlmEnabled } = useHandoverStore();

  return (
    <Card variant="elevated">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-primary" aria-hidden />
          {t('platformKillSwitchLabel')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3 min-h-[48px]">
          <Checkbox
            id="platform-slm-enabled"
            data-testid="platform-slm-killswitch"
            checked={globalSlmEnabled}
            onCheckedChange={(checked) => handoverStore.setGlobalSlmEnabled(checked === true)}
          />
          <label htmlFor="platform-slm-enabled" className="text-sm font-medium text-on-surface">
            Enable SLM summarization globally across all organizations (`slm.enabled`)
          </label>
        </div>
      </CardContent>
    </Card>
  );
}
