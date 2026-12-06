'use client';

import { useTranslations } from 'next-intl';
import { Badge, Card, CardContent, CardHeader, CardTitle } from '@caredose/ui';
import { useHandoverStore } from '@/components/shared/handover-store';
import { ShieldCheck } from 'lucide-react';

/**
 * Displays nurse-approved shift updates for the consented resident ONLY when
 * orgSettings.familyVisibleUpdates is enabled. Never shows raw AI output or keywords.
 */
export function FamilyHandoverUpdatesSection({
  consentedResidentId = 'res-a',
}: {
  consentedResidentId?: string;
}) {
  const t = useTranslations('handover');
  const { orgSettings, drafts } = useHandoverStore();

  if (!orgSettings.familyVisibleUpdates) {
    return null;
  }

  const publishedDrafts = drafts.filter(
    (d) => d.publishedToFamily && (d.status === 'reviewed' || d.status === 'acknowledged'),
  );

  if (publishedDrafts.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3" data-testid="family-handover-updates">
      <h3 className="text-base font-semibold font-heading text-on-surface flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-success" aria-hidden />
        {t('familyApprovedHeading')}
      </h3>
      {publishedDrafts.map((draft) => {
        const entry = draft.entries.find(
          (e) => e.residentId === consentedResidentId && Boolean(e.familyVisibleText),
        );
        if (!entry) return null;
        return (
          <Card key={draft.id} variant="elevated">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm">
                  {entry.residentDisplayName} · {draft.shiftDate}
                </CardTitle>
                <Badge variant="success">Nurse approved</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-on-surface">{entry.familyVisibleText}</p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
