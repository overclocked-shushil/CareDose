'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Badge, Card, CardContent, CardHeader, CardTitle } from '@caredose/ui';
import type { HandoverDraft } from '@caredose/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { ShieldCheck } from 'lucide-react';

function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001').replace(/\/+$/, '');
}

/**
 * Displays nurse-approved shift updates for the authenticated patient or
 * consented family member from GET /api/handovers. Never shows raw AI output or keywords.
 */
export function FamilyHandoverUpdatesSection() {
  const t = useTranslations('handover');
  const [publishedDrafts, setPublishedDrafts] = useState<HandoverDraft[]>([]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    (async () => {
      try {
        const supabase = createBrowserSupabaseClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.access_token || !active) return;

        const res = await fetch(`${getApiBaseUrl()}/api/handovers`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (!res.ok || !active) return;
        const drafts = (await res.json()) as HandoverDraft[];
        if (active) {
          setPublishedDrafts(drafts);
        }
      } catch {
        // Handled by parent workspace error state if session/API is unavailable
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (publishedDrafts.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3" data-testid="family-handover-updates">
      <h3 className="text-base font-semibold font-heading text-on-surface flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-success" aria-hidden />
        {t('familyApprovedHeading')}
      </h3>
      {publishedDrafts.map((draft) =>
        draft.entries
          .filter((e) => Boolean(e.familyVisibleText))
          .map((entry) => (
            <Card key={`${draft.id}-${entry.residentId}`} variant="elevated">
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
          )),
      )}
    </div>
  );
}
