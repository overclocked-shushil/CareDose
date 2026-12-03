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
  PlatformAuditCategory,
  PlatformAuditEventItem,
  PlatformAuditOutcome,
} from '@/components/shared/workspace-data';
import { Download, Eye, Info, Search, ShieldCheck, X } from 'lucide-react';

const AUDIT_CATEGORIES: readonly ('all' | PlatformAuditCategory)[] = [
  'all',
  'Authentication Events',
  'Organization Events',
  'Administrative Events',
  'Security Events',
  'System Events',
];

const AUDIT_OUTCOMES: readonly ('all' | PlatformAuditOutcome)[] = [
  'all',
  'Success',
  'Failure',
  'Denied',
];

function getOutcomeVariant(outcome: PlatformAuditOutcome): 'success' | 'error' | 'warning' {
  if (outcome === 'Success') return 'success';
  if (outcome === 'Denied') return 'error';
  return 'warning';
}

function AuditFilterBar({ mobile = false }: { mobile?: boolean }) {
  const t = useTranslations('shells.platform.audit');
  const state = usePlatformWorkspace();

  const hasFilters =
    state.auditSearch !== '' ||
    state.auditCategoryFilter !== 'all' ||
    state.auditOutcomeFilter !== 'all' ||
    state.auditFromDate !== '' ||
    state.auditToDate !== '';

  return (
    <div className="space-y-3">
      <div
        className={
          mobile
            ? 'space-y-2.5'
            : 'flex flex-wrap items-end justify-between gap-3 min-w-0'
        }
      >
        <div className={mobile ? 'relative' : 'relative flex-1 min-w-[200px] max-w-sm'}>
          <Search
            className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden
          />
          <Input
            value={state.auditSearch}
            onChange={(e) => {
              state.setAuditSearch(e.target.value);
              state.setAuditPage(1);
            }}
            placeholder={t('searchPlaceholder')}
            className="pl-9 w-full"
            aria-label={t('searchPlaceholder')}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={state.auditCategoryFilter}
            onChange={(e) => {
              state.setAuditCategoryFilter(e.target.value as 'all' | PlatformAuditCategory);
              state.setAuditPage(1);
            }}
            aria-label="Audit category filter"
            className="min-h-[40px] px-3 rounded-md border border-outline bg-surface text-xs text-on-surface"
          >
            {AUDIT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'all' ? t('allCategories') : cat}
              </option>
            ))}
          </select>

          <select
            value={state.auditOutcomeFilter}
            onChange={(e) => {
              state.setAuditOutcomeFilter(e.target.value as 'all' | PlatformAuditOutcome);
              state.setAuditPage(1);
            }}
            aria-label="Audit outcome filter"
            className="min-h-[40px] px-3 rounded-md border border-outline bg-surface text-xs text-on-surface"
          >
            {AUDIT_OUTCOMES.map((out) => (
              <option key={out} value={out}>
                {out === 'all' ? t('allOutcomes') : out}
              </option>
            ))}
          </select>

          <Input
            type="date"
            value={state.auditFromDate}
            onChange={(e) => {
              state.setAuditFromDate(e.target.value);
              state.setAuditPage(1);
            }}
            aria-label="From date"
            className="w-auto min-h-[40px] text-xs"
          />
          <Input
            type="date"
            value={state.auditToDate}
            onChange={(e) => {
              state.setAuditToDate(e.target.value);
              state.setAuditPage(1);
            }}
            aria-label="To date"
            className="w-auto min-h-[40px] text-xs"
          />

          {hasFilters && (
            <Button
              variant="ghost"
              size="compact"
              onClick={state.clearAuditFilters}
              leadingIcon={<X className="w-3.5 h-3.5" />}
            >
              {t('clearFilters')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function PlatformAuditView() {
  const t = useTranslations('shells.platform.audit');
  const state = usePlatformWorkspace();
  const [selectedEvent, setSelectedEvent] = useState<PlatformAuditEventItem | null>(null);
  const [exportNoticeOpen, setExportNoticeOpen] = useState(false);

  const summaryCards = [
    { label: 'Total Events', value: state.auditSummary.total, color: 'text-primary' },
    {
      label: 'Administrative Actions',
      value: state.auditSummary.administrative,
      color: 'text-on-surface',
    },
    {
      label: 'Authentication Events',
      value: state.auditSummary.authentication,
      color: 'text-primary',
    },
    { label: 'Security Events', value: state.auditSummary.security, color: 'text-warning' },
    {
      label: 'Failed Access Attempts',
      value: state.auditSummary.failedAttempts,
      color: 'text-error',
    },
  ];

  const pageHeader = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-bold font-heading text-on-surface">{t('title')}</h2>
          <Badge variant="primary">{t('appendOnlyBadge')}</Badge>
        </div>
        <p className="text-sm text-on-surface-variant">{t('subtitle')}</p>
      </div>
      <Button
        variant="outline"
        size="compact"
        onClick={() => setExportNoticeOpen(true)}
        leadingIcon={<Download className="w-4 h-4" />}
      >
        {t('exportCsv')}
      </Button>
    </div>
  );

  const previewBanner = (
    <div className="space-y-2">
      <div className="flex items-start gap-2.5 p-3 rounded-md bg-surface-container border border-outline-variant text-xs text-on-surface-variant">
        <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden />
        <p>{t('previewNotice')}</p>
      </div>
      {exportNoticeOpen && (
        <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-primary/10 border border-primary/25 text-xs text-on-surface">
          <span>
            {t('exportPreviewMsg')} ({state.filteredAuditLogs.length} matching records)
          </span>
          <Button variant="ghost" size="compact" onClick={() => setExportNoticeOpen(false)}>
            {t('close')}
          </Button>
        </div>
      )}
    </div>
  );

  const paginationControls = (
    <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant/60 text-xs">
      <span className="text-on-surface-variant font-mono">
        Page {state.auditPage} of {state.auditTotalPages} · {state.filteredAuditLogs.length} events
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="compact"
          disabled={state.auditPage <= 1}
          onClick={() => state.setAuditPage((p) => Math.max(1, p - 1))}
        >
          {t('previous')}
        </Button>
        <Button
          variant="outline"
          size="compact"
          disabled={state.auditPage >= state.auditTotalPages}
          onClick={() => state.setAuditPage((p) => Math.min(state.auditTotalPages, p + 1))}
        >
          {t('next')}
        </Button>
      </div>
    </div>
  );

  const detailDialog = (
    <Dialog open={!!selectedEvent} onOpenChange={(open) => !open && setSelectedEvent(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Audit Event Details — {selectedEvent?.eventId}</DialogTitle>
          <DialogDescription>
            Append-only audit record. Historical audit events cannot be modified or deleted.
          </DialogDescription>
        </DialogHeader>
        {selectedEvent && (
          <div className="space-y-3 text-xs mt-2">
            <div className="flex items-center justify-between pb-2 border-b border-outline-variant">
              <span className="font-semibold text-sm text-on-surface">
                {selectedEvent.eventType}
              </span>
              <Badge variant={getOutcomeVariant(selectedEvent.outcome)}>
                {selectedEvent.outcome}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-on-surface-variant">Event ID</p>
                <p className="font-mono font-medium text-on-surface">{selectedEvent.eventId}</p>
              </div>
              <div>
                <p className="text-on-surface-variant">Timestamp</p>
                <p className="font-mono font-medium text-on-surface">{selectedEvent.timestamp}</p>
              </div>
              <div>
                <p className="text-on-surface-variant">Actor ID / Role</p>
                <p className="font-mono font-medium text-on-surface">
                  {selectedEvent.actorId} · {selectedEvent.role}
                </p>
              </div>
              <div>
                <p className="text-on-surface-variant">Organization ID</p>
                <p className="font-mono font-medium text-on-surface">
                  {selectedEvent.organizationId ?? 'Platform-Wide'}
                </p>
              </div>
              <div>
                <p className="text-on-surface-variant">Resource Type / ID</p>
                <p className="font-mono font-medium text-on-surface">
                  {selectedEvent.resourceType} · {selectedEvent.resourceId}
                </p>
              </div>
              <div>
                <p className="text-on-surface-variant">Correlation ID</p>
                <p className="font-mono font-medium text-on-surface">
                  {selectedEvent.correlationId}
                </p>
              </div>
              <div>
                <p className="text-on-surface-variant">IP Address (Masked)</p>
                <p className="font-mono font-medium text-on-surface">{selectedEvent.ipAddress}</p>
              </div>
              <div>
                <p className="text-on-surface-variant">Category</p>
                <p className="font-medium text-on-surface">{selectedEvent.category}</p>
              </div>
            </div>
            <div className="p-3 rounded-md bg-surface-container space-y-1">
              <p className="font-semibold text-on-surface">Redacted Metadata Summary</p>
              <p className="text-on-surface-variant">{selectedEvent.metadataSummary}</p>
            </div>
            <div className="flex justify-end pt-1">
              <Button variant="outline" size="compact" onClick={() => setSelectedEvent(null)}>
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
            <AuditFilterBar mobile />
            <div className="space-y-3">
              {state.paginatedAuditLogs.map((evt) => (
                <Card key={evt.eventId} variant="elevated">
                  <CardContent className="py-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-on-surface">{evt.eventType}</p>
                        <p className="text-xs font-mono text-on-surface-variant">
                          {evt.eventId} · {evt.actor}
                        </p>
                      </div>
                      <Badge variant={getOutcomeVariant(evt.outcome)}>{evt.outcome}</Badge>
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      {evt.organizationName} · {evt.resourceType}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] font-mono text-on-surface-variant">
                        {evt.timestamp}
                      </span>
                      <Button
                        variant="outline"
                        size="compact"
                        onClick={() => setSelectedEvent(evt)}
                      >
                        {t('viewDetails')}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            {paginationControls}
          </div>
        )}
        tablet={() => (
          <div className="space-y-5">
            {pageHeader}
            {previewBanner}
            <div className="grid grid-cols-5 gap-3">
              {summaryCards.map((c) => (
                <Card key={c.label} variant="elevated">
                  <CardContent className="py-3 text-center">
                    <p className={`text-xl font-bold font-heading ${c.color}`}>{c.value}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5">{c.label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
            <AuditFilterBar />
            <div className="grid grid-cols-2 gap-4">
              {state.paginatedAuditLogs.map((evt) => (
                <Card key={evt.eventId} variant="elevated">
                  <CardContent className="py-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-on-surface">{evt.eventType}</p>
                        <p className="text-xs font-mono text-on-surface-variant">
                          {evt.eventId} · {evt.actor} ({evt.role})
                        </p>
                      </div>
                      <Badge variant={getOutcomeVariant(evt.outcome)}>{evt.outcome}</Badge>
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      {evt.organizationName} · {evt.resourceType}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs font-mono text-on-surface-variant">
                        {evt.timestamp}
                      </span>
                      <Button
                        variant="outline"
                        size="compact"
                        onClick={() => setSelectedEvent(evt)}
                      >
                        {t('viewDetails')}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            {paginationControls}
          </div>
        )}
        desktop={() => (
          <div className="space-y-6">
            {pageHeader}
            {previewBanner}
            <div className="grid grid-cols-5 gap-4">
              {summaryCards.map((c) => (
                <Card key={c.label} variant="elevated">
                  <CardContent className="pt-4 pb-3 flex items-center justify-between">
                    <div>
                      <p className={`text-2xl font-bold font-heading ${c.color}`}>{c.value}</p>
                      <p className="text-xs font-medium text-on-surface mt-0.5">{c.label}</p>
                    </div>
                    <ShieldCheck className="w-5 h-5 text-on-surface-variant" aria-hidden />
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card variant="elevated">
              <CardHeader className="flex flex-col gap-3 pb-3">
                <CardTitle className="text-base">
                  Audit Event Log ({state.filteredAuditLogs.length})
                </CardTitle>
                <AuditFilterBar />
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-outline-variant">
                        {[
                          'Timestamp',
                          'Actor',
                          'Role',
                          'Organization',
                          'Event Type',
                          'Resource',
                          'Result',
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
                      {state.paginatedAuditLogs.length === 0 ? (
                        <tr>
                          <td
                            colSpan={8}
                            className="py-6 text-center text-sm text-on-surface-variant"
                          >
                            No audit events match the current filters.
                          </td>
                        </tr>
                      ) : (
                        state.paginatedAuditLogs.map((evt) => (
                          <tr key={evt.eventId}>
                            <td className="py-3 pr-4 font-mono text-xs text-on-surface-variant whitespace-nowrap">
                              {evt.timestamp}
                            </td>
                            <td className="py-3 pr-4 font-medium text-on-surface">{evt.actor}</td>
                            <td className="py-3 pr-4 text-on-surface-variant">{evt.role}</td>
                            <td className="py-3 pr-4 text-on-surface-variant">
                              {evt.organizationName}
                            </td>
                            <td className="py-3 pr-4 text-on-surface">{evt.eventType}</td>
                            <td className="py-3 pr-4 text-on-surface-variant">{evt.resourceType}</td>
                            <td className="py-3 pr-4">
                              <Badge variant={getOutcomeVariant(evt.outcome)}>{evt.outcome}</Badge>
                            </td>
                            <td className="py-3">
                              <Button
                                variant="outline"
                                size="compact"
                                onClick={() => setSelectedEvent(evt)}
                                leadingIcon={<Eye className="w-3.5 h-3.5" />}
                              >
                                {t('viewDetails')}
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                {paginationControls}
              </CardContent>
            </Card>
          </div>
        )}
      />
      {detailDialog}
    </>
  );
}
