'use client';

import { useState } from 'react';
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
  StatusBadge,
} from '@caredose/ui';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { useFamilyWorkspace } from '@/components/shared/useFamilyWorkspace';
import type {
  FamilyAdminHistoryItem,
  FamilyHistoryStatus,
} from '@/components/shared/workspace-data';
import { Calendar, Clock, Eye, FileText, Search, X } from 'lucide-react';

const HISTORY_STATUS_FILTERS: readonly { id: 'all' | FamilyHistoryStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'administered', label: 'Administered' },
  { id: 'delayed', label: 'Delayed' },
  { id: 'refused', label: 'Refused' },
  { id: 'not_given', label: 'Not Given' },
  { id: 'missed', label: 'Missed' },
];

function HistoryFilterBar({
  mobile = false,
}: {
  mobile?: boolean;
}) {
  const state = useFamilyWorkspace();
  const hasFilters =
    state.historySearch !== '' ||
    state.historyStatusFilter !== 'all' ||
    state.historyFromDate !== '' ||
    state.historyToDate !== '';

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
            value={state.historySearch}
            onChange={(e) => state.setHistorySearch(e.target.value)}
            placeholder="Search medication or caregiver..."
            className="pl-9 w-full"
            aria-label="Search medication or caregiver"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <label htmlFor="history-from-date" className="text-xs text-on-surface-variant">
              From
            </label>
            <Input
              id="history-from-date"
              type="date"
              value={state.historyFromDate}
              onChange={(e) => state.setHistoryFromDate(e.target.value)}
              className="w-auto min-h-[40px] text-xs"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <label htmlFor="history-to-date" className="text-xs text-on-surface-variant">
              To
            </label>
            <Input
              id="history-to-date"
              type="date"
              value={state.historyToDate}
              onChange={(e) => state.setHistoryToDate(e.target.value)}
              className="w-auto min-h-[40px] text-xs"
            />
          </div>
          {hasFilters && (
            <Button
              variant="ghost"
              size="compact"
              onClick={state.clearHistoryFilters}
              leadingIcon={<X className="w-3.5 h-3.5" />}
            >
              Clear filters
            </Button>
          )}
        </div>
      </div>

      <div
        className={
          mobile
            ? 'flex items-center gap-1.5 overflow-x-auto max-w-full pb-1'
            : 'flex flex-wrap items-center gap-1.5 min-w-0'
        }
      >
        {HISTORY_STATUS_FILTERS.map((f) => (
          <Button
            key={f.id}
            variant={state.historyStatusFilter === f.id ? 'primary' : 'outline'}
            size="compact"
            className="shrink-0"
            onClick={() => state.setHistoryStatusFilter(f.id)}
          >
            {f.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

function HistoryRecordCard({
  item,
  onSelect,
}: {
  item: FamilyAdminHistoryItem;
  onSelect: (item: FamilyAdminHistoryItem) => void;
}) {
  return (
    <Card variant="elevated">
      <CardContent className="py-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-sm text-on-surface truncate">
              {item.medication} · <span className="font-mono text-xs">{item.dose}</span>
            </p>
            <p className="text-xs text-on-surface-variant mt-0.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden />
              <span>
                {item.date} · {item.scheduledWindow}
              </span>
            </p>
          </div>
          <StatusBadge status={item.recordedStatus} />
        </div>

        <div className="text-xs text-on-surface-variant space-y-0.5">
          <p>
            <strong className="text-on-surface">Recorded By:</strong> {item.recordedBy}
          </p>
          <p className="flex items-center gap-1 font-mono">
            <Clock className="w-3 h-3 shrink-0" aria-hidden />
            <span>{item.recordedAt}</span>
          </p>
          {item.notes && <p className="pt-0.5">{item.notes}</p>}
        </div>

        <div className="pt-1 flex justify-end">
          <Button
            variant="outline"
            size="compact"
            onClick={() => onSelect(item)}
            leadingIcon={<Eye className="w-3.5 h-3.5" />}
          >
            View details
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function FamilyHistoryView() {
  const state = useFamilyWorkspace();
  const [selectedRecord, setSelectedRecord] = useState<FamilyAdminHistoryItem | null>(null);

  const summaryCards = [
    { label: 'Total Recorded', value: state.historySummary.total, color: 'text-primary' },
    { label: 'Administered', value: state.historySummary.administered, color: 'text-success' },
    { label: 'Delayed', value: state.historySummary.delayed, color: 'text-warning' },
    { label: 'Refused', value: state.historySummary.refused, color: 'text-on-surface' },
    { label: 'Not Given', value: state.historySummary.notGiven, color: 'text-on-surface-variant' },
    { label: 'Missed', value: state.historySummary.missed, color: 'text-error' },
  ];

  const pageHeader = (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className="text-xl font-bold font-heading text-on-surface">Administration History</h2>
        <p className="text-sm text-on-surface-variant mt-0.5">
          View medication administration records shared by your authorized care facility.
        </p>
      </div>
      <Badge variant="neutral">Read-Only Record</Badge>
    </div>
  );

  const detailDialog = (
    <Dialog open={!!selectedRecord} onOpenChange={(open) => !open && setSelectedRecord(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Administration Record Details</DialogTitle>
          <DialogDescription>
            Read-only recordkeeping summary shared by your authorized care facility.
          </DialogDescription>
        </DialogHeader>
        {selectedRecord && (
          <div className="space-y-3 text-sm mt-2">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-outline-variant">
              <div>
                <p className="font-semibold text-on-surface">{selectedRecord.medication}</p>
                <p className="text-xs text-on-surface-variant font-mono">{selectedRecord.dose}</p>
              </div>
              <StatusBadge status={selectedRecord.recordedStatus} />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-on-surface-variant">Scheduled Window</p>
                <p className="font-medium text-on-surface">{selectedRecord.scheduledWindow}</p>
              </div>
              <div>
                <p className="text-on-surface-variant">Recorded Date &amp; Time</p>
                <p className="font-medium font-mono text-on-surface">
                  {selectedRecord.date} · {selectedRecord.recordedAt}
                </p>
              </div>
              <div>
                <p className="text-on-surface-variant">Recorded By</p>
                <p className="font-medium text-on-surface">{selectedRecord.recordedBy}</p>
              </div>
            </div>

            {selectedRecord.notes && (
              <div className="p-3 rounded-md bg-surface-container text-xs space-y-1">
                <p className="font-semibold text-on-surface">Recordkeeping Notes</p>
                <p className="text-on-surface-variant">{selectedRecord.notes}</p>
              </div>
            )}

            {selectedRecord.eventHistory && selectedRecord.eventHistory.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <p className="font-semibold text-on-surface">Event History</p>
                <ul className="space-y-1 text-on-surface-variant list-disc pl-4">
                  {selectedRecord.eventHistory.map((evt, idx) => (
                    <li key={idx} className="font-mono">
                      {evt}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <Button variant="outline" size="compact" onClick={() => setSelectedRecord(null)}>
                Close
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

            <div className="grid grid-cols-3 gap-2">
              {summaryCards.map((c) => (
                <Card key={c.label} variant="elevated">
                  <CardContent className="py-2.5 text-center">
                    <p className={`text-lg font-bold font-heading ${c.color}`}>{c.value}</p>
                    <p className="text-[11px] text-on-surface-variant leading-tight">{c.label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <HistoryFilterBar mobile />

            <div className="space-y-3">
              {state.filteredHistory.length === 0 ? (
                <Card variant="tonal">
                  <CardContent className="py-6 text-center text-sm text-on-surface-variant">
                    No administration records match the selected filters.
                  </CardContent>
                </Card>
              ) : (
                state.filteredHistory.map((item) => (
                  <HistoryRecordCard key={item.id} item={item} onSelect={setSelectedRecord} />
                ))
              )}
            </div>
          </div>
        )}
        tablet={() => (
          <div className="space-y-5">
            {pageHeader}

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
              {summaryCards.map((c) => (
                <Card key={c.label} variant="elevated">
                  <CardContent className="py-3 text-center">
                    <p className={`text-xl font-bold font-heading ${c.color}`}>{c.value}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5">{c.label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <HistoryFilterBar />

            <div className="grid grid-cols-2 gap-4">
              {state.filteredHistory.length === 0 ? (
                <Card variant="tonal" className="col-span-2">
                  <CardContent className="py-6 text-center text-sm text-on-surface-variant">
                    No administration records match the selected filters.
                  </CardContent>
                </Card>
              ) : (
                state.filteredHistory.map((item) => (
                  <HistoryRecordCard key={item.id} item={item} onSelect={setSelectedRecord} />
                ))
              )}
            </div>
          </div>
        )}
        desktop={() => (
          <div className="space-y-6">
            {pageHeader}

            <div className="grid grid-cols-6 gap-4">
              {summaryCards.map((c) => (
                <Card key={c.label} variant="elevated">
                  <CardContent className="pt-4 pb-3">
                    <p className={`text-2xl font-bold font-heading ${c.color}`}>{c.value}</p>
                    <p className="text-xs font-medium text-on-surface mt-0.5">{c.label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card variant="elevated">
              <CardHeader className="flex flex-col gap-3 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" aria-hidden />
                    Recorded Administration Events ({state.filteredHistory.length})
                  </CardTitle>
                  <span className="text-xs text-on-surface-variant">Sample Preview Data</span>
                </div>
                <HistoryFilterBar />
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-outline-variant">
                        {[
                          'Date',
                          'Scheduled Window',
                          'Medication',
                          'Recorded Status',
                          'Recorded By',
                          'Recorded At',
                          'Notes',
                          'Details',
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
                      {state.filteredHistory.length === 0 ? (
                        <tr>
                          <td
                            colSpan={8}
                            className="py-6 text-center text-sm text-on-surface-variant"
                          >
                            No administration records match the selected filters.
                          </td>
                        </tr>
                      ) : (
                        state.filteredHistory.map((item) => (
                          <tr key={item.id}>
                            <td className="py-3 pr-4 whitespace-nowrap text-on-surface">
                              {item.date}
                            </td>
                            <td className="py-3 pr-4 text-on-surface-variant">
                              {item.scheduledWindow}
                            </td>
                            <td className="py-3 pr-4 font-medium text-on-surface">
                              {item.medication}{' '}
                              <span className="font-mono text-xs text-on-surface-variant">
                                ({item.dose})
                              </span>
                            </td>
                            <td className="py-3 pr-4">
                              <StatusBadge status={item.recordedStatus} />
                            </td>
                            <td className="py-3 pr-4 text-on-surface-variant">{item.recordedBy}</td>
                            <td className="py-3 pr-4 font-mono text-xs text-on-surface-variant whitespace-nowrap">
                              {item.recordedAt}
                            </td>
                            <td className="py-3 pr-4 text-xs text-on-surface-variant max-w-[220px] truncate">
                              {item.notes ?? '—'}
                            </td>
                            <td className="py-3">
                              <Button
                                variant="outline"
                                size="compact"
                                onClick={() => setSelectedRecord(item)}
                                leadingIcon={<Eye className="w-3.5 h-3.5" />}
                              >
                                Details
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      />
      {detailDialog}
    </>
  );
}
