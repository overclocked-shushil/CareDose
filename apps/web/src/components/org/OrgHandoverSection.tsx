'use client';

import { useTranslations } from 'next-intl';
import { Badge, Card, CardContent, CardHeader, CardTitle, Checkbox } from '@caredose/ui';
import { handoverStore, useHandoverStore } from '@/components/shared/handover-store';
import { Settings, History } from 'lucide-react';

export function OrgHandoverSection() {
  const t = useTranslations('handover');
  const { orgSettings, drafts } = useHandoverStore();

  return (
    <div className="space-y-4">
      <Card variant="elevated">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Settings className="w-4 h-4 text-primary" aria-hidden />
            {t('orgSettingsTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3 min-h-[48px]">
            <Checkbox
              id="org-slm-enabled"
              checked={orgSettings.slmEnabled}
              onCheckedChange={(checked) =>
                handoverStore.updateOrgSettings({ slmEnabled: checked === true })
              }
            />
            <label htmlFor="org-slm-enabled" className="text-sm font-medium text-on-surface">
              {t('orgEnableSlm')}
            </label>
          </div>

          <div className="flex items-center gap-3 min-h-[48px]">
            <Checkbox
              id="org-family-visible"
              data-testid="org-family-visible-toggle"
              checked={orgSettings.familyVisibleUpdates}
              onCheckedChange={(checked) =>
                handoverStore.updateOrgSettings({ familyVisibleUpdates: checked === true })
              }
            />
            <label htmlFor="org-family-visible" className="text-sm font-medium text-on-surface">
              {t('orgEnableFamily')}
            </label>
          </div>

          <p className="text-xs text-on-surface-variant font-mono">
            Shift ends (Asia/Kolkata IST):{' '}
            {orgSettings.shiftStartHoursIst.map((h) => `${String(h).padStart(2, '0')}:00`).join(', ')}
          </p>
        </CardContent>
      </Card>

      <Card variant="elevated">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <History className="w-4 h-4 text-primary" aria-hidden />
            {t('orgHistoryTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {drafts.length === 0 ? (
            <p className="text-sm text-on-surface-variant">
              No shift handover drafts generated yet.
            </p>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-outline-variant text-on-surface-variant">
                  <th className="py-2 pr-3 font-medium">Shift</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium">Reviewed By</th>
                  <th className="py-2 font-medium">Acknowledged By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {drafts.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2 pr-3 font-mono text-on-surface">
                      {d.shiftDate} · {d.shiftWindow}
                    </td>
                    <td className="py-2 pr-3">
                      <Badge variant={d.status === 'acknowledged' ? 'success' : 'neutral'}>
                        {d.status}
                      </Badge>
                    </td>
                    <td className="py-2 pr-3 text-on-surface-variant">{d.reviewedBy ?? '—'}</td>
                    <td className="py-2 text-on-surface-variant">{d.acknowledgedBy ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
