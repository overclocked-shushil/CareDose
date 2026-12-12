'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  InformationalNotice,
  LoadingState,
  Textarea,
} from '@caredose/ui';
import {
  SHIFT_WINDOW_VALUES,
  formatOrganizationDateTime,
  type HandoverDraft,
  type HandoverEntry,
  type Locale,
  type ShiftWindow,
} from '@caredose/shared';
import { LocalizedStatusBadge } from '@/components/shared/LocalizedStatusBadge';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { CheckCircle2, ChevronDown, ChevronUp, Edit3, Printer, RefreshCw, Sparkles } from 'lucide-react';

function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001').replace(/\/+$/, '');
}

async function getBearerToken(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = createBrowserSupabaseClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

export function NurseHandoverView() {
  const t = useTranslations('handover');
  const locale = useLocale() as Locale;

  const [drafts, setDrafts] = useState<HandoverDraft[]>([]);
  const [selectedShift, setSelectedShift] = useState<ShiftWindow>('morning_afternoon');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedOriginals, setExpandedOriginals] = useState<Record<string, boolean>>({});
  const [editingEntry, setEditingEntry] = useState<HandoverEntry | null>(null);
  const [editText, setEditText] = useState('');
  const [confirmMode, setConfirmMode] = useState<'review' | 'acknowledge' | null>(null);

  const loadFromApi = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = await getBearerToken();
      if (!token) {
        setDrafts([]);
        setErrorMsg('Authentication session required to load shift handovers.');
        return;
      }
      const res = await fetch(`${getApiBaseUrl()}/api/handovers`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        setDrafts([]);
        setErrorMsg(body.message ?? `Unable to load shift handovers (${res.status}).`);
        return;
      }
      const data = (await res.json()) as HandoverDraft[];
      setDrafts(data);
    } catch (err) {
      setDrafts([]);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach handover API.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFromApi();
  }, [loadFromApi]);

  const activeDraft = drafts[0] ?? null;
  const previousDrafts = drafts.slice(1);

  const residentsWithObservations = useMemo(() => {
    if (!activeDraft) return [];
    return activeDraft.entries.filter((e) =>
      Boolean(e.originalObservations || (e.observationSummary && e.aiMeta?.validated)),
    );
  }, [activeDraft]);

  const allOriginalsExpanded = useMemo(() => {
    if (!activeDraft) return false;
    return residentsWithObservations.every((e) => Boolean(expandedOriginals[e.residentId]));
  }, [activeDraft, residentsWithObservations, expandedOriginals]);

  const hasSlmUnavailableFallback = useMemo(() => {
    if (!activeDraft) return false;
    return activeDraft.entries.some(
      (e) =>
        Boolean(e.observationSummary || e.originalObservations) &&
        e.aiMeta?.validated === false &&
        (e.aiMeta?.fallbackReason === 'slm_unavailable' ||
          e.aiMeta?.fallbackReason === 'circuit_open'),
    );
  }, [activeDraft]);

  const hasValidationFallback = useMemo(() => {
    if (!activeDraft) return false;
    return activeDraft.entries.some(
      (e) =>
        Boolean(e.observationSummary || e.originalObservations) &&
        e.aiMeta?.validated === false &&
        e.aiMeta?.fallbackReason !== 'slm_unavailable' &&
        e.aiMeta?.fallbackReason !== 'circuit_open',
    );
  }, [activeDraft]);

  const canReviewDraft =
    Boolean(activeDraft) &&
    activeDraft?.status === 'draft' &&
    allOriginalsExpanded;

  const canAcknowledgeDraft =
    Boolean(activeDraft) &&
    activeDraft?.status === 'reviewed';

  const handleGenerate = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const token = await getBearerToken();
      if (!token) {
        throw new Error('Authentication session required to generate a handover.');
      }
      const res = await fetch(`${getApiBaseUrl()}/api/handovers/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ shiftWindow: selectedShift }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? `Failed to generate handover (${res.status}).`);
      }
      await loadFromApi();
      setExpandedOriginals({});
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Generation failed');
    } finally {
      setLoading(false);
    }
  };

  const toggleOriginal = (residentId: string) => {
    setExpandedOriginals((prev) => ({ ...prev, [residentId]: !prev[residentId] }));
  };

  const openEdit = (entry: HandoverEntry) => {
    setEditingEntry(entry);
    setEditText(entry.observationSummary ?? entry.originalObservations ?? '');
  };

  const handleSaveEdit = async () => {
    if (!activeDraft || !editingEntry) return;
    setErrorMsg(null);
    try {
      const token = await getBearerToken();
      if (!token) {
        throw new Error('Authentication session required to save review edits.');
      }
      const res = await fetch(`${getApiBaseUrl()}/api/handovers/${activeDraft.id}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          entries: [
            {
              residentId: editingEntry.residentId,
              observationSummary: editText,
            },
          ],
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? `Failed to save edit (${res.status}).`);
      }
      await loadFromApi();
      setEditingEntry(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save edit.');
    }
  };

  const handleConfirmAction = async () => {
    if (!activeDraft || !confirmMode) return;
    setErrorMsg(null);
    try {
      const token = await getBearerToken();
      if (!token) {
        throw new Error('Authentication session required.');
      }
      const endpoint = confirmMode === 'review' ? 'review' : 'acknowledge';
      const res = await fetch(`${getApiBaseUrl()}/api/handovers/${activeDraft.id}/${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? `Failed to ${confirmMode} handover (${res.status}).`);
      }
      await loadFromApi();
      setConfirmMode(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h2 className="text-xl font-bold font-heading text-on-surface">{t('title')}</h2>
          <p className="text-sm text-on-surface-variant">{t('subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Shift window"
            value={selectedShift}
            onChange={(e) => setSelectedShift(e.target.value as ShiftWindow)}
            className="min-h-[48px] px-3 rounded-md border border-outline bg-surface text-sm text-on-surface"
          >
            {SHIFT_WINDOW_VALUES.map((win) => (
              <option key={win} value={win}>
                {win.replace('_', ' -> ')}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            onClick={() => void loadFromApi()}
            disabled={loading}
            leadingIcon={<RefreshCw className="w-4 h-4" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            data-testid="generate-handover-btn"
            onClick={() => void handleGenerate()}
            disabled={loading}
            leadingIcon={<Sparkles className="w-4 h-4" />}
          >
            {t('generateNow')}
          </Button>
          <Button
            variant="outline"
            onClick={() => window.print()}
            leadingIcon={<Printer className="w-4 h-4" />}
          >
            {t('printSheet')}
          </Button>
        </div>
      </div>

      {errorMsg && (
        <ErrorState
          title="Unable to load shift handover"
          description={errorMsg}
          action={
            <Button variant="outline" onClick={() => void loadFromApi()}>
              Retry
            </Button>
          }
        />
      )}

      {loading && <LoadingState label="Loading shift handovers..." />}

      {!loading && !errorMsg && hasSlmUnavailableFallback && (
        <div data-testid="slm-unavailable-notice">
          <InformationalNotice
            title={t('fallbackBadge')}
            description={t('slmUnavailableNotice')}
          />
        </div>
      )}

      {!loading && !errorMsg && !hasSlmUnavailableFallback && hasValidationFallback && (
        <div data-testid="validation-fallback-notice">
          <InformationalNotice
            title={t('fallbackBadge')}
            description={t('validationFallbackNotice')}
          />
        </div>
      )}

      {!loading && !errorMsg && !activeDraft && (
        <EmptyState
          title={t('emptyTitle')}
          description={t('emptyDescription')}
          action={
            <Button variant="primary" onClick={() => void handleGenerate()}>
              {t('generateNow')}
            </Button>
          }
        />
      )}

      {!loading && activeDraft && (
        <div className="space-y-4 print-handover-sheet">
          <Card variant="tonal">
            <CardContent className="pt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="primary" data-testid="handover-status-badge">
                    {activeDraft.status}
                  </Badge>
                  <span className="text-sm font-mono text-on-surface-variant">
                    {activeDraft.shiftDate} · {activeDraft.shiftWindow}
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant">
                  Generated {formatOrganizationDateTime(activeDraft.createdAt, locale)}
                  {activeDraft.reviewedBy ? ` · Reviewed by ${activeDraft.reviewedBy}` : ''}
                  {activeDraft.acknowledgedBy
                    ? ` · Acknowledged by ${activeDraft.acknowledgedBy}`
                    : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 no-print">
                <Button
                  variant="primary"
                  data-testid="mark-reviewed-btn"
                  disabled={!canReviewDraft}
                  onClick={() => setConfirmMode('review')}
                  leadingIcon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {t('markReviewed')}
                </Button>
                <Button
                  variant="secondary"
                  data-testid="acknowledge-btn"
                  disabled={!canAcknowledgeDraft}
                  onClick={() => setConfirmMode('acknowledge')}
                >
                  {t('acknowledge')}
                </Button>
              </div>
            </CardContent>
          </Card>

          {activeDraft.status === 'draft' && !allOriginalsExpanded && (
            <p className="text-xs text-on-surface-variant no-print">{t('expandAllHint')}</p>
          )}

          <div className="grid grid-cols-1 gap-4">
            {activeDraft.entries.map((entry) => {
              const isExpanded = Boolean(expandedOriginals[entry.residentId]);
              const summaryText = entry.observationSummary?.trim() ?? '';
              const hasSummary = Boolean(summaryText);
              const fallbackReason = entry.aiMeta?.fallbackReason;
              const isGatewayUnavailable =
                !entry.humanEdited &&
                entry.aiMeta?.validated === false &&
                (fallbackReason === 'slm_unavailable' ||
                  fallbackReason === 'circuit_open' ||
                  fallbackReason === 'slm_disabled');
              const isAiRejected =
                !entry.humanEdited &&
                entry.aiMeta?.validated === false &&
                !isGatewayUnavailable;
              const isFallback = isGatewayUnavailable || isAiRejected;
              const isValidatedAi =
                hasSummary && !entry.humanEdited && entry.aiMeta?.validated === true;

              return (
                <Card key={entry.residentId} data-testid={`handover-card-${entry.residentId}`}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="text-base">
                        {entry.residentDisplayName} · {entry.bed}
                      </CardTitle>
                      <div className="flex flex-wrap items-center gap-2">
                        {isValidatedAi && (
                          <Badge variant="neutral">{t('aiSummaryBadge')}</Badge>
                        )}
                        {isFallback && (
                          <Badge variant="warning">
                            {isGatewayUnavailable
                              ? 'AI / Gateway unavailable'
                              : 'Fallback to factual observations'}
                          </Badge>
                        )}
                        {entry.humanEdited && (
                          <Badge variant="primary">{t('humanEditedBadge')}</Badge>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {hasSummary && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-on-surface-variant">
                          {entry.humanEdited
                            ? `${t('humanEditedBadge')}:`
                            : isValidatedAi
                              ? `${t('aiSummaryBadge')}:`
                              : isGatewayUnavailable
                                ? 'AI / Gateway unavailable — factual observations preserved:'
                                : `AI summary rejected (${fallbackReason ?? 'validation_failed'}) — factual observations preserved:`}
                        </p>
                        {isFallback ? (
                          <div
                            role="alert"
                            className="p-3 rounded-md bg-warning/10 border border-warning/30 text-sm text-on-surface"
                          >
                            <p className="text-xs font-semibold text-warning mb-1">
                              {isGatewayUnavailable
                                ? 'SLM / Gateway service unavailable — unvalidated fallback (not AI-summarized):'
                                : `Safety validator rejected AI output (${fallbackReason ?? 'validation_failed'}) — original factual observations preserved:`}
                            </p>
                            <p>{summaryText}</p>
                          </div>
                        ) : (
                          <div className="p-3 rounded-md bg-surface-container-low border border-outline-variant">
                            <p
                              data-testid={`ai-summary-${entry.residentId}`}
                              className="text-sm text-on-surface whitespace-pre-line"
                            >
                              {summaryText}
                            </p>
                          </div>
                        )}
                        {entry.humanEdited && entry.originalAiSummary && (
                          <div className="p-2.5 rounded-md bg-surface border border-outline-variant text-xs text-on-surface-variant">
                            <p className="font-semibold text-on-surface mb-1">
                              Original {t('aiSummaryBadge')}:
                            </p>
                            <p>{entry.originalAiSummary}</p>
                          </div>
                        )}
                      </div>
                    )}

                    <div>
                      <p className="text-xs font-medium text-on-surface-variant mb-2">
                        {t('medicationEvents')}
                      </p>
                      <div className="space-y-2">
                        {entry.medicationEvents.map((ev) => (
                          <div
                            key={ev.id}
                            className="p-2.5 rounded-md bg-surface-container-low border border-outline-variant text-xs space-y-1"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-medium text-on-surface">
                                {ev.medicationName} ({ev.doseLabel})
                              </span>
                              <div className="flex items-center gap-2">
                                <LocalizedStatusBadge status={ev.status} />
                                <span className="font-mono text-[11px] text-on-surface-variant">
                                  {formatOrganizationDateTime(
                                    ev.recordedAt ?? ev.scheduledAt,
                                    locale,
                                  )}
                                </span>
                                {ev.recordedBy && (
                                  <span className="text-[11px] text-on-surface-variant">
                                    · {ev.recordedBy}
                                  </span>
                                )}
                              </div>
                            </div>
                            {ev.note && (
                              <p className="text-on-surface-variant">{ev.note}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {entry.originalObservations === null && !hasSummary ? (
                      <p className="text-sm text-on-surface-variant italic">
                        {t('noObservations')}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {entry.attentionKeywords.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-medium text-on-surface-variant">
                              {t('keywordsLabel')}:
                            </span>
                            {entry.attentionKeywords.map((kw) => (
                              <span
                                key={kw}
                                className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface text-xs border border-outline-variant"
                              >
                                {kw}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 no-print">
                          {entry.originalObservations !== null && (
                            <Button
                              variant="outline"
                              data-testid={`toggle-original-${entry.residentId}`}
                              onClick={() => toggleOriginal(entry.residentId)}
                              leadingIcon={
                                isExpanded ? (
                                  <ChevronUp className="w-4 h-4" />
                                ) : (
                                  <ChevronDown className="w-4 h-4" />
                                )
                              }
                            >
                              {isExpanded ? t('hideOriginal') : t('showOriginal')}
                            </Button>
                          )}
                          {activeDraft.status === 'draft' && hasSummary && (
                            <Button
                              variant="outline"
                              data-testid={`edit-entry-${entry.residentId}`}
                              onClick={() => openEdit(entry)}
                              leadingIcon={<Edit3 className="w-4 h-4" />}
                            >
                              {t('editSummary')}
                            </Button>
                          )}
                        </div>

                        {isExpanded && entry.originalObservations !== null && (
                          <div
                            data-testid={`original-note-${entry.residentId}`}
                            className="p-3 rounded-md bg-surface border border-outline-variant text-sm text-on-surface-variant"
                          >
                            <p className="text-xs font-semibold text-on-surface mb-1">
                              {t('originalNoteTitle')}
                            </p>
                            <p>{entry.originalObservations}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {previousDrafts.length > 0 && (
        <div className="space-y-3 no-print">
          <h3 className="text-base font-semibold font-heading text-on-surface">
            {t('previousDrafts')}
          </h3>
          <div className="space-y-2">
            {previousDrafts.map((prev) => (
              <Card key={prev.id} variant="tonal">
                <CardContent className="py-3 flex items-center justify-between gap-3 text-sm">
                  <span className="font-mono text-on-surface">
                    {prev.shiftDate} · {prev.shiftWindow}
                  </span>
                  <Badge variant="neutral">{prev.status}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      <Dialog open={Boolean(editingEntry)} onOpenChange={(open) => !open && setEditingEntry(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t('editSummary')} — {editingEntry?.residentDisplayName}
            </DialogTitle>
            <DialogDescription>
              Edits create a new version and preserve the original AI-generated text.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            rows={4}
            aria-label="Edit handover summary"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingEntry(null)}>
              {t('cancel')}
            </Button>
            <Button variant="primary" onClick={() => void handleSaveEdit()}>
              {t('saveEdit')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(confirmMode)} onOpenChange={(open) => !open && setConfirmMode(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmMode === 'review' ? t('confirmReviewTitle') : t('confirmAckTitle')}
            </DialogTitle>
            <DialogDescription>
              {confirmMode === 'review' ? t('confirmReviewDesc') : t('confirmAckDesc')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmMode(null)}>
              {t('cancel')}
            </Button>
            <Button
              variant="primary"
              data-testid="confirm-handover-action"
              onClick={() => void handleConfirmAction()}
            >
              {confirmMode === 'review' ? t('markReviewed') : t('acknowledge')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
