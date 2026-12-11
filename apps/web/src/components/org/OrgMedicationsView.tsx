'use client';

import { useCallback, useEffect, useState } from 'react';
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
  FormField,
  InformationalNotice,
  Input,
  LoadingState,
} from '@caredose/ui';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { BellRing, CheckCircle2, Edit3, Eye, Pill, Plus, Power, RefreshCw, Search } from 'lucide-react';

type ScheduleWindow = 'Morning' | 'Afternoon' | 'Evening';

interface ScheduleItem {
  id: string;
  organizationId: string;
  healthId: string;
  maskedHealthId: string;
  residentName: string;
  roomBed: string;
  patientStatus: string;
  medicationName: string;
  doseLabel: string;
  prescribingClinicianRef: string;
  frequencyLabel: string;
  scheduledWindow: ScheduleWindow;
  scheduledTimeIst: string;
  windowStartTimeIst: string;
  windowEndTimeIst: string;
  isOvernight?: boolean;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
  status?: 'upcoming' | 'active' | 'expired' | 'inactive';
  operationalNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ScheduleSummary {
  totalSchedules: number;
  activeSchedules: number;
  upcomingSchedules?: number;
  expiredSchedules?: number;
  inactiveSchedules: number;
  residentsCovered: number;
}

interface ResidentOption {
  healthId: string;
  maskedHealthId: string;
  preferredName: string;
  fullLegalName: string;
  roomNumber: string;
  bedNumber: string;
  patientStatus: string;
}

interface AuditHistoryItem {
  id: string;
  event_type: string;
  actor_role: string;
  outcome: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

interface ScheduleFormState {
  healthId: string;
  medicationName: string;
  doseLabel: string;
  prescribingClinicianRef: string;
  frequencyLabel: string;
  scheduledWindow: ScheduleWindow;
  windowStartTimeIst: string;
  windowEndTimeIst: string;
  isOvernight: boolean;
  startDate: string;
  endDate: string;
  operationalNotes: string;
  correctionReason: string;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const ist = new Date(now.getTime() + 330 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

const INITIAL_FORM = (): ScheduleFormState => ({
  healthId: '',
  medicationName: '',
  doseLabel: '',
  prescribingClinicianRef: '',
  frequencyLabel: 'Once Daily',
  scheduledWindow: 'Morning',
  windowStartTimeIst: '08:00',
  windowEndTimeIst: '09:00',
  isOvernight: false,
  startDate: getTodayIsoDate(),
  endDate: '',
  operationalNotes: '',
  correctionReason: '',
});

function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001').replace(/\/+$/, '');
}

async function getToken(): Promise<string | null> {
  const supabase = createBrowserSupabaseClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

function scheduleStatusBadge(item: ScheduleItem): {
  variant: 'success' | 'primary' | 'warning' | 'neutral';
  label: string;
} {
  const st = item.status ?? (item.isActive ? 'active' : 'inactive');
  if (st === 'active') return { variant: 'success', label: 'Active' };
  if (st === 'upcoming') return { variant: 'primary', label: 'Upcoming' };
  if (st === 'expired') return { variant: 'warning', label: 'Expired' };
  return { variant: 'neutral', label: 'Inactive' };
}

export function OrgMedicationsView() {
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [summary, setSummary] = useState<ScheduleSummary>({
    totalSchedules: 0,
    activeSchedules: 0,
    upcomingSchedules: 0,
    expiredSchedules: 0,
    inactiveSchedules: 0,
    residentsCovered: 0,
  });
  const [residents, setResidents] = useState<ResidentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'upcoming' | 'active' | 'expired' | 'inactive'
  >('all');
  const [windowFilter, setWindowFilter] = useState<'all' | ScheduleWindow>('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ScheduleItem | null>(null);
  const [detailTarget, setDetailTarget] = useState<{
    schedule: ScheduleItem;
    administrationEventsCount: number;
    history: AuditHistoryItem[];
  } | null>(null);

  const [form, setForm] = useState<ScheduleFormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [demoDialogOpen, setDemoDialogOpen] = useState(false);
  const [demoRecipientCount, setDemoRecipientCount] = useState<number | null>(null);
  const [demoSending, setDemoSending] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoResult, setDemoResult] = useState<{
    twilioEnabled: boolean;
    totalRecipients: number;
    sent: number;
    failed: number;
    skipped: number;
    message: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) {
        setError('Authentication session required.');
        setLoading(false);
        return;
      }
      const params = new URLSearchParams({
        page: String(page),
        pageSize: '20',
      });
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (windowFilter !== 'all') params.set('window', windowFilter);
      if (search.trim()) params.set('search', search.trim());

      const headers = { Authorization: `Bearer ${token}` };
      const base = getApiBaseUrl();
      const [schedRes, resRes] = await Promise.all([
        fetch(`${base}/api/medication-schedules?${params.toString()}`, { headers }),
        fetch(`${base}/api/patients?pageSize=100`, { headers }),
      ]);

      if (!schedRes.ok) {
        const body = await schedRes.json().catch(() => ({}));
        throw new Error(body.message || `Failed to load schedules (${schedRes.status})`);
      }

      const schedJson = await schedRes.json();
      setSchedules(schedJson.items ?? []);
      setSummary(
        schedJson.summary ?? {
          totalSchedules: 0,
          activeSchedules: 0,
          upcomingSchedules: 0,
          expiredSchedules: 0,
          inactiveSchedules: 0,
          residentsCovered: 0,
        },
      );
      setTotalPages(schedJson.pagination?.totalPages ?? 1);

      if (resRes.ok) {
        const resJson = await resRes.json();
        setResidents(
          (resJson.items ?? []).filter(
            (r: ResidentOption) => r.patientStatus !== 'discharged',
          ),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load medication schedules');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, windowFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openDemoAlertDialog = async () => {
    setDemoError(null);
    setDemoResult(null);
    setDemoDialogOpen(true);
    setDemoRecipientCount(null);
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(
        `${getApiBaseUrl()}/api/medication-schedules/demo-alert/recipients-count`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (res.ok) {
        const json = (await res.json()) as { count?: number };
        setDemoRecipientCount(json.count ?? 0);
      }
    } catch {
      setDemoRecipientCount(null);
    }
  };

  const handleConfirmDemoAlert = async () => {
    if (demoSending) return;
    setDemoSending(true);
    setDemoError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Authentication session required');
      const res = await fetch(`${getApiBaseUrl()}/api/medication-schedules/demo-alert`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.message || `Failed to send demo alert (${res.status})`);
      }
      setDemoResult(json);
      setDemoDialogOpen(false);
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : 'Failed to send demo SMS alert');
    } finally {
      setDemoSending(false);
    }
  };

  const openCreate = () => {
    setForm(INITIAL_FORM());
    setFormError(null);
    setCreateOpen(true);
  };

  const openEdit = (item: ScheduleItem) => {
    setForm({
      healthId: item.healthId,
      medicationName: item.medicationName,
      doseLabel: item.doseLabel,
      prescribingClinicianRef: item.prescribingClinicianRef,
      frequencyLabel: item.frequencyLabel,
      scheduledWindow: item.scheduledWindow,
      windowStartTimeIst: item.windowStartTimeIst || item.scheduledTimeIst,
      windowEndTimeIst: item.windowEndTimeIst || '09:00',
      isOvernight: Boolean(item.isOvernight),
      startDate: item.startDate,
      endDate: item.endDate ?? '',
      operationalNotes: item.operationalNotes ?? '',
      correctionReason: '',
    });
    setFormError(null);
    setEditTarget(item);
  };

  const openDetail = async (item: ScheduleItem) => {
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(`${getApiBaseUrl()}/api/medication-schedules/${item.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        throw new Error(`Failed to load schedule detail (${res.status})`);
      }
      const json = await res.json();
      setDetailTarget(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load schedule details');
    }
  };

  const validateWindowTimes = (): string | null => {
    if (!form.windowStartTimeIst.trim() || !form.windowEndTimeIst.trim()) {
      return 'Both Window Start Time and Window End Time are required.';
    }
    if (form.windowStartTimeIst === form.windowEndTimeIst) {
      return 'Window End Time must differ from Window Start Time.';
    }
    if (!form.isOvernight && form.windowEndTimeIst < form.windowStartTimeIst) {
      return 'Window End Time must be later than Window Start Time for same-day windows (enable Overnight if it crosses midnight).';
    }
    if (form.isOvernight && form.windowEndTimeIst > form.windowStartTimeIst) {
      return 'Overnight cross-midnight windows must have an End Time earlier in the day than Start Time.';
    }
    return null;
  };

  const handleCreate = async () => {
    if (
      !form.healthId ||
      !form.medicationName.trim() ||
      !form.doseLabel.trim() ||
      !form.prescribingClinicianRef.trim() ||
      !form.frequencyLabel.trim() ||
      !form.startDate.trim()
    ) {
      setFormError('All mandatory schedule fields must be completed.');
      return;
    }
    const windowErr = validateWindowTimes();
    if (windowErr) {
      setFormError(windowErr);
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Authentication session required');

      const res = await fetch(`${getApiBaseUrl()}/api/medication-schedules`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          healthId: form.healthId,
          medicationName: form.medicationName.trim(),
          doseLabel: form.doseLabel.trim(),
          prescribingClinicianRef: form.prescribingClinicianRef.trim(),
          frequencyLabel: form.frequencyLabel.trim(),
          scheduledWindow: form.scheduledWindow,
          windowStartTimeIst: form.windowStartTimeIst.trim(),
          windowEndTimeIst: form.windowEndTimeIst.trim(),
          isOvernight: form.isOvernight,
          startDate: form.startDate.trim(),
          endDate: form.endDate.trim() || null,
          operationalNotes: form.operationalNotes.trim() || null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.message || `Failed to create schedule (${res.status})`);
      }

      setCreateOpen(false);
      setBanner(`Medication schedule created for ${json.residentName ?? form.healthId}.`);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create schedule');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!editTarget) return;
    if (!form.correctionReason.trim()) {
      setFormError('A documented correction reason is required for auditability.');
      return;
    }
    const windowErr = validateWindowTimes();
    if (windowErr) {
      setFormError(windowErr);
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Authentication session required');

      const res = await fetch(`${getApiBaseUrl()}/api/medication-schedules/${editTarget.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          medicationName: form.medicationName.trim(),
          doseLabel: form.doseLabel.trim(),
          prescribingClinicianRef: form.prescribingClinicianRef.trim(),
          frequencyLabel: form.frequencyLabel.trim(),
          scheduledWindow: form.scheduledWindow,
          windowStartTimeIst: form.windowStartTimeIst.trim(),
          windowEndTimeIst: form.windowEndTimeIst.trim(),
          isOvernight: form.isOvernight,
          startDate: form.startDate.trim(),
          endDate: form.endDate.trim() || null,
          operationalNotes: form.operationalNotes.trim() || null,
          correctionReason: form.correctionReason.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.message || `Failed to update schedule (${res.status})`);
      }

      setEditTarget(null);
      setBanner(`Schedule correction recorded for ${json.medicationName}.`);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to update schedule');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (item: ScheduleItem) => {
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(`${getApiBaseUrl()}/api/medication-schedules/${item.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.message || `Failed to update status (${res.status})`);
      }
      setBanner(
        `Schedule for ${item.medicationName} marked ${!item.isActive ? 'Active' : 'Inactive'}.`,
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update schedule status');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold font-heading text-on-surface">
            Medication Schedules
          </h2>
          <p className="text-xs text-on-surface-variant">
            Record documented medication schedules for active residents so assigned nurses see them in MAR.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="compact"
            onClick={() => void loadData()}
            leadingIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Refresh
          </Button>
          <Button
            variant="secondary"
            size="compact"
            disabled={demoSending}
            onClick={() => void openDemoAlertDialog()}
            leadingIcon={<BellRing className="w-3.5 h-3.5" />}
          >
            Trigger Demo Alert
          </Button>
          <Button
            variant="primary"
            size="compact"
            onClick={openCreate}
            leadingIcon={<Plus className="w-3.5 h-3.5" />}
          >
            Add Schedule
          </Button>
        </div>
      </div>

      <InformationalNotice
        title="Recordkeeping Only — No Clinical Advice"
        description="Enter only documented medication schedules from an authorized prescribing source. CareDose does not prescribe, recommend, or calculate doses."
      />

      {banner && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-success/30 bg-success/10 px-3 py-2 text-xs text-on-surface">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-success" aria-hidden />
            {banner}
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-on-surface-variant hover:text-on-surface"
          >
            Dismiss
          </button>
        </div>
      )}

      {demoResult && (
        <div
          role={demoResult.twilioEnabled ? 'status' : 'alert'}
          className={`flex flex-wrap items-center justify-between gap-3 rounded-md border px-3 py-2.5 text-xs ${
            demoResult.twilioEnabled
              ? 'border-success/30 bg-success/10 text-on-surface'
              : 'border-warning/30 bg-warning/10 text-on-surface'
          }`}
        >
          <div className="space-y-0.5">
            <p className="font-semibold">{demoResult.message}</p>
            <p className="text-on-surface-variant">
              Successfully sent: <strong>{demoResult.sent}</strong> · Failed:{' '}
              <strong>{demoResult.failed}</strong> · Skipped: <strong>{demoResult.skipped}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDemoResult(null)}
            className="text-on-surface-variant hover:text-on-surface"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Schedules', value: summary.totalSchedules, tone: 'text-on-surface' },
          { label: 'Active Schedules', value: summary.activeSchedules, tone: 'text-success' },
          { label: 'Upcoming', value: summary.upcomingSchedules ?? 0, tone: 'text-primary' },
          { label: 'Expired', value: summary.expiredSchedules ?? 0, tone: 'text-warning' },
          { label: 'Inactive', value: summary.inactiveSchedules, tone: 'text-on-surface-variant' },
        ].map((kpi) => (
          <Card key={kpi.label} variant="elevated">
            <CardContent className="pt-4 pb-3">
              <p className={`text-2xl font-bold font-heading ${kpi.tone}`}>{kpi.value}</p>
              <p className="text-xs font-medium text-on-surface-variant mt-0.5">{kpi.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters & Table */}
      <Card variant="elevated">
        <CardHeader className="pb-3 space-y-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Pill className="w-4 h-4 text-primary" aria-hidden />
            Organization Medication Schedules
          </CardTitle>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search
                className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden
              />
              <Input
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="Search resident, medication, Health ID, or source..."
                className="pl-9 w-full"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'upcoming', 'active', 'expired', 'inactive'] as const).map((st) => (
                <Button
                  key={st}
                  variant={statusFilter === st ? 'primary' : 'outline'}
                  size="compact"
                  className="capitalize"
                  onClick={() => {
                    setPage(1);
                    setStatusFilter(st);
                  }}
                >
                  {st}
                </Button>
              ))}
              {(['all', 'Morning', 'Afternoon', 'Evening'] as const).map((w) => (
                <Button
                  key={w}
                  variant={windowFilter === w ? 'primary' : 'outline'}
                  size="compact"
                  onClick={() => {
                    setPage(1);
                    setWindowFilter(w);
                  }}
                >
                  {w === 'all' ? 'All Windows' : w}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <LoadingState label="Loading medication schedules..." />
          ) : error ? (
            <ErrorState
              title="Unable to load medication schedules"
              description={error}
              action={
                <Button variant="outline" size="compact" onClick={() => void loadData()}>
                  Retry
                </Button>
              }
            />
          ) : schedules.length === 0 ? (
            <EmptyState
              title="No medication schedules found"
              description="Create a documented medication schedule for an active resident so assigned nurses see it in their MAR dashboard."
              action={
                <Button variant="primary" size="compact" onClick={openCreate}>
                  Add Schedule
                </Button>
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-outline-variant">
                      {[
                        'Resident',
                        'Medication & Instructions',
                        'Timing & Frequency',
                        'Authorized Source',
                        'Dates',
                        'Status',
                        'Actions',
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
                    {schedules.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-on-surface">{item.residentName}</p>
                          <p className="text-xs text-on-surface-variant font-mono">
                            {item.maskedHealthId} · {item.roomBed}
                          </p>
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-on-surface">{item.medicationName}</p>
                          <p className="text-xs text-on-surface-variant">{item.doseLabel}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <p className="text-on-surface">
                            {item.scheduledWindow} ·{' '}
                            <span className="font-mono text-xs">
                              {item.windowStartTimeIst || item.scheduledTimeIst} –{' '}
                              {item.windowEndTimeIst || item.scheduledTimeIst} IST
                            </span>
                            {item.isOvernight && (
                              <span className="ml-1 text-[11px] text-on-surface-variant">
                                (Overnight)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-on-surface-variant">{item.frequencyLabel}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-on-surface-variant">
                          {item.prescribingClinicianRef}
                        </td>
                        <td className="py-3 pr-4 text-xs font-mono text-on-surface-variant">
                          {item.startDate}
                          {item.endDate ? ` → ${item.endDate}` : ' → Ongoing'}
                        </td>
                        <td className="py-3 pr-4">
                          {(() => {
                            const badge = scheduleStatusBadge(item);
                            return <Badge variant={badge.variant}>{badge.label}</Badge>;
                          })()}
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="compact"
                              onClick={() => void openDetail(item)}
                              leadingIcon={<Eye className="w-3.5 h-3.5" />}
                            >
                              View
                            </Button>
                            <Button
                              variant="outline"
                              size="compact"
                              onClick={() => openEdit(item)}
                              leadingIcon={<Edit3 className="w-3.5 h-3.5" />}
                            >
                              Correct
                            </Button>
                            <Button
                              variant="outline"
                              size="compact"
                              onClick={() => void handleToggleStatus(item)}
                              leadingIcon={<Power className="w-3.5 h-3.5" />}
                            >
                              {item.isActive ? 'Deactivate' : 'Activate'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-4 text-xs text-on-surface-variant">
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="compact"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="compact"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog
        open={createOpen || editTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCreateOpen(false);
            setEditTarget(null);
          }
        }}
      >
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editTarget ? 'Correct Medication Schedule' : 'Add Medication Schedule'}
            </DialogTitle>
            <DialogDescription>
              {editTarget
                ? 'Schedule corrections are logged to the append-only audit trail with your documented reason.'
                : 'Enter documented medication schedule details for an active resident.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            {formError && (
              <div className="rounded-md border border-error/30 bg-error/10 px-3 py-2 text-xs text-error">
                {formError}
              </div>
            )}

            {!editTarget && (
              <FormField id="med-sched-resident" label="Resident" required>
                <select
                  id="med-sched-resident"
                  value={form.healthId}
                  onChange={(e) => setForm((f) => ({ ...f, healthId: e.target.value }))}
                  className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface"
                >
                  <option value="">Select active resident...</option>
                  {residents.map((r) => (
                    <option key={r.healthId} value={r.healthId}>
                      {r.preferredName || r.fullLegalName} ({r.maskedHealthId} · Room {r.roomNumber} / Bed {r.bedNumber})
                    </option>
                  ))}
                </select>
              </FormField>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField id="med-sched-name" label="Medication Name" required>
                <Input
                  id="med-sched-name"
                  value={form.medicationName}
                  onChange={(e) => setForm((f) => ({ ...f, medicationName: e.target.value }))}
                  placeholder="Documented medication name"
                />
              </FormField>
              <FormField id="med-sched-dose" label="Documented Dose / Instructions" required>
                <Input
                  id="med-sched-dose"
                  value={form.doseLabel}
                  onChange={(e) => setForm((f) => ({ ...f, doseLabel: e.target.value }))}
                  placeholder="e.g., 1 tablet as documented"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField id="med-sched-source" label="Authorized Prescriber / Source Ref" required>
                <Input
                  id="med-sched-source"
                  value={form.prescribingClinicianRef}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, prescribingClinicianRef: e.target.value }))
                  }
                  placeholder="e.g., Chart Ref #..."
                />
              </FormField>
              <FormField id="med-sched-freq" label="Schedule Frequency" required>
                <Input
                  id="med-sched-freq"
                  value={form.frequencyLabel}
                  onChange={(e) => setForm((f) => ({ ...f, frequencyLabel: e.target.value }))}
                  placeholder="e.g., Once Daily"
                />
              </FormField>
            </div>

            <FormField id="med-sched-window" label="Shift Window" required>
              <select
                id="med-sched-window"
                value={form.scheduledWindow}
                onChange={(e) =>
                  setForm((f) => ({ ...f, scheduledWindow: e.target.value as ScheduleWindow }))
                }
                className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface"
              >
                <option value="Morning">Morning</option>
                <option value="Afternoon">Afternoon</option>
                <option value="Evening">Evening</option>
              </select>
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField id="med-sched-start-time" label="Window Start Time (IST)" required>
                <Input
                  id="med-sched-start-time"
                  type="time"
                  value={form.windowStartTimeIst}
                  onChange={(e) => setForm((f) => ({ ...f, windowStartTimeIst: e.target.value }))}
                />
              </FormField>
              <FormField id="med-sched-end-time" label="Window End Time (IST)" required>
                <Input
                  id="med-sched-end-time"
                  type="time"
                  value={form.windowEndTimeIst}
                  onChange={(e) => setForm((f) => ({ ...f, windowEndTimeIst: e.target.value }))}
                />
              </FormField>
            </div>

            <label className="flex items-center gap-2 text-xs text-on-surface-variant">
              <input
                type="checkbox"
                checked={form.isOvernight}
                onChange={(e) => setForm((f) => ({ ...f, isOvernight: e.target.checked }))}
              />
              <span>Overnight window (crosses midnight into next day)</span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField id="med-sched-start" label="Start Date" required>
                <Input
                  id="med-sched-start"
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                />
              </FormField>
              <FormField id="med-sched-end" label="End Date (optional)">
                <Input
                  id="med-sched-end"
                  type="date"
                  value={form.endDate}
                  onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                />
              </FormField>
            </div>

            <FormField id="med-sched-notes" label="Operational Notes">
              <Input
                id="med-sched-notes"
                value={form.operationalNotes}
                onChange={(e) => setForm((f) => ({ ...f, operationalNotes: e.target.value }))}
                placeholder="Optional operational handling notes"
              />
            </FormField>

            {editTarget && (
              <FormField id="med-sched-reason" label="Correction Reason (Audit Trail)" required>
                <Input
                  id="med-sched-reason"
                  value={form.correctionReason}
                  onChange={(e) => setForm((f) => ({ ...f, correctionReason: e.target.value }))}
                  placeholder="Reason for updating this documented schedule"
                />
              </FormField>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setCreateOpen(false);
                setEditTarget(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={submitting}
              onClick={() => void (editTarget ? handleEdit() : handleCreate())}
            >
              {submitting ? 'Saving...' : editTarget ? 'Save Correction' : 'Create Schedule'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail & History Dialog */}
      <Dialog open={detailTarget !== null} onOpenChange={(open) => !open && setDetailTarget(null)}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Medication Schedule Details & Audit History</DialogTitle>
            <DialogDescription>
              {detailTarget?.schedule.residentName} · {detailTarget?.schedule.maskedHealthId}
            </DialogDescription>
          </DialogHeader>
          {detailTarget && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-md border border-outline-variant p-3">
                <div>
                  <span className="text-on-surface-variant">Medication:</span>{' '}
                  <strong className="text-on-surface">{detailTarget.schedule.medicationName}</strong>
                </div>
                <div>
                  <span className="text-on-surface-variant">Instructions:</span>{' '}
                  <strong className="text-on-surface">{detailTarget.schedule.doseLabel}</strong>
                </div>
                <div>
                  <span className="text-on-surface-variant">Window / Time:</span>{' '}
                  <strong className="text-on-surface">
                    {detailTarget.schedule.scheduledWindow} ·{' '}
                    {detailTarget.schedule.windowStartTimeIst ||
                      detailTarget.schedule.scheduledTimeIst}{' '}
                    –{' '}
                    {detailTarget.schedule.windowEndTimeIst ||
                      detailTarget.schedule.scheduledTimeIst}{' '}
                    IST
                  </strong>
                </div>
                <div>
                  <span className="text-on-surface-variant">Frequency:</span>{' '}
                  <strong className="text-on-surface">{detailTarget.schedule.frequencyLabel}</strong>
                </div>
                <div>
                  <span className="text-on-surface-variant">Authorized Source:</span>{' '}
                  <strong className="text-on-surface">
                    {detailTarget.schedule.prescribingClinicianRef}
                  </strong>
                </div>
                <div>
                  <span className="text-on-surface-variant">MAR Events Recorded:</span>{' '}
                  <strong className="text-on-surface">
                    {detailTarget.administrationEventsCount}
                  </strong>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-on-surface mb-2">Audit History</h4>
                {detailTarget.history.length === 0 ? (
                  <p className="text-on-surface-variant">No audit events recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {detailTarget.history.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-md border border-outline-variant p-2.5 flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-medium text-on-surface">{ev.event_type}</p>
                          <p className="text-on-surface-variant">
                            Role: {ev.actor_role} · Outcome: {ev.outcome}
                          </p>
                        </div>
                        <span className="font-mono text-[11px] text-on-surface-variant">
                          {new Date(ev.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailTarget(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Demo SMS Alert Confirmation Dialog */}
      <Dialog
        open={demoDialogOpen}
        onOpenChange={(open) => {
          if (!open && !demoSending) setDemoDialogOpen(false);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send Demo Alert?</DialogTitle>
            <DialogDescription>
              This will send an SMS alert to all active nurses and caregivers in this organization.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2 text-xs">
            <p className="text-on-surface">
              <strong>Recipients:</strong>{' '}
              {demoRecipientCount === null
                ? 'Loading active nurses and caregivers...'
                : `${demoRecipientCount} active nurse(s) / caregiver(s)`}
            </p>
            {demoError && (
              <div
                role="alert"
                className="rounded-md border border-error/30 bg-error/10 px-3 py-2 text-error"
              >
                {demoError}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={demoSending}
              onClick={() => setDemoDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={demoSending}
              onClick={() => void handleConfirmDemoAlert()}
            >
              {demoSending ? 'Sending...' : 'Confirm & Send'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
