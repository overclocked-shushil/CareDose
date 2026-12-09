'use client';

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import type {
  DoseItem,
  DoseStatus,
  NurseAlertCategory,
  NurseAlertItem,
  NurseResidentCareStatus,
  NurseResidentItem,
} from './workspace-data';

export type NurseSection = 'mar' | 'handover' | 'residents' | 'shift' | 'alerts';

export interface NurseShiftRecord {
  id: string;
  shiftName: string;
  shiftWindow: string;
  shiftDate: string;
  timeRange: string;
  assignedUnit: string;
  status: string;
  assignedStaffName: string;
  isCurrentUser: boolean;
}

export interface NurseInventoryRecord {
  id: string;
  item_name: string;
  category: string;
  unit: string;
  storage_unit: string;
  current_stock: number;
  reorder_threshold: number;
  alert_state: 'OK' | 'Low' | 'Reorder';
  expiry_date: string | null;
  updated_at: string;
}

function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001').replace(/\/+$/, '');
}

async function getAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = createBrowserSupabaseClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

function useNurseWorkspaceState() {
  const [doses, setDoses] = useState<DoseItem[]>([]);
  const [residents, setResidents] = useState<NurseResidentItem[]>([]);
  const [alerts, setAlerts] = useState<NurseAlertItem[]>([]);
  const [shifts, setShifts] = useState<NurseShiftRecord[]>([]);
  const [activeShift, setActiveShift] = useState<NurseShiftRecord | null>(null);
  const [shiftStartHoursIst, setShiftStartHoursIst] = useState<number[]>([7, 14, 21]);
  const [inventory, setInventory] = useState<NurseInventoryRecord[]>([]);
  const [organizationName, setOrganizationName] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NurseSection>('mar');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DoseStatus>('all');

  const [residentSearch, setResidentSearch] = useState('');
  const [residentStatusFilter, setResidentStatusFilter] = useState<'all' | NurseResidentCareStatus>(
    'all',
  );
  const [residentPage, setResidentPage] = useState(1);

  const [alertFilter, setAlertFilter] = useState<'all' | NurseAlertCategory>('all');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const token = await getAccessToken();
      if (!token) {
        setError('Authentication session required to load care records.');
        setDoses([]);
        setResidents([]);
        setAlerts([]);
        setShifts([]);
        setInventory([]);
        setLoading(false);
        return;
      }

      const headers = { Authorization: `Bearer ${token}` };
      const base = getApiBaseUrl();

      const [dashRes, resRes, alertsRes, shiftsRes, invRes] = await Promise.all([
        fetch(`${base}/api/nurse/dashboard`, { headers }),
        fetch(`${base}/api/nurse/residents?pageSize=100`, { headers }),
        fetch(`${base}/api/nurse/alerts`, { headers }),
        fetch(`${base}/api/nurse/shifts`, { headers }),
        fetch(`${base}/api/nurse/inventory`, { headers }),
      ]);

      if (!dashRes.ok || !resRes.ok || !alertsRes.ok || !shiftsRes.ok) {
        const failed = [dashRes, resRes, alertsRes, shiftsRes].find((r) => !r.ok);
        throw new Error(`Unable to load nurse workspace (${failed?.status ?? 500})`);
      }

      const [dashJson, resJson, alertsJson, shiftsJson, invJson] = await Promise.all([
        dashRes.json(),
        resRes.json(),
        alertsRes.json(),
        shiftsRes.json(),
        invRes.ok ? invRes.json() : Promise.resolve({ items: [] }),
      ]);

      setOrganizationName(dashJson.organizationName ?? '');
      setDoses(
        (dashJson.marItems ?? []).map(
          (m: {
            id: string;
            residentName: string;
            room: string;
            medication: string;
            dose: string;
            scheduledTime: string;
            status: DoseStatus;
          }) => ({
            id: m.id,
            residentName: m.residentName,
            room: m.room,
            medication: m.medication,
            dose: m.dose,
            scheduledTime: m.scheduledTime,
            status: m.status,
          }),
        ),
      );

      setResidents(
        (resJson.items ?? []).map(
          (r: {
            id: string;
            name: string;
            maskedHealthId: string;
            roomBed: string;
            assignedCaregiver: string;
            residentStatus: NurseResidentCareStatus;
            doseStatus: DoseStatus;
          }) => ({
            id: r.id,
            name: r.name,
            maskedHealthId: r.maskedHealthId,
            roomBed: r.roomBed,
            assignedCaregiver: r.assignedCaregiver,
            residentStatus: r.residentStatus,
            doseStatus: r.doseStatus,
          }),
        ),
      );

      const dbAlerts: NurseAlertItem[] = (alertsJson.items ?? []).map(
        (a: {
          id: string;
          category: string;
          title: string;
          maskedHealthId?: string | null;
          targetReference: string;
          detail: string;
          status: string;
          escalationStatus?: string;
          assignedToName?: string;
          createdAt: string;
        }) => ({
          id: a.id,
          category: (
            ['overdue', 'due', 'missed', 'delayed', 'refused', 'not_given'].includes(a.category)
              ? a.category
              : 'overdue'
          ) as NurseAlertCategory,
          title: a.title,
          residentName: a.targetReference,
          maskedHealthId: a.maskedHealthId ?? 'Facility',
          roomBed: a.assignedToName ? `Assigned: ${a.assignedToName}` : 'Unassigned',
          medication: a.category,
          timestamp: a.createdAt,
          alertStatus:
            a.status === 'follow_up_required'
              ? 'Follow-up Required'
              : a.escalationStatus === 'acknowledged'
                ? 'Scheduled Reminder'
                : 'Open',
          note: a.detail,
        }),
      );

      setAlerts(dbAlerts);
      setShifts(shiftsJson.shifts ?? []);
      setActiveShift(shiftsJson.activeShift ?? null);
      setShiftStartHoursIst(shiftsJson.shiftStartHoursIst ?? [7, 14, 21]);
      setInventory(invJson.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load nurse workspace');
      setDoses([]);
      setResidents([]);
      setAlerts([]);
      setShifts([]);
      setInventory([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const overdueDoses = useMemo(() => doses.filter((d) => d.status === 'overdue'), [doses]);
  const dueDoses = useMemo(() => doses.filter((d) => d.status === 'due'), [doses]);
  const upcomingDoses = useMemo(() => doses.filter((d) => d.status === 'upcoming'), [doses]);
  const administeredDoses = useMemo(() => doses.filter((d) => d.status === 'administered'), [doses]);
  const refusedDoses = useMemo(() => doses.filter((d) => d.status === 'refused'), [doses]);
  const doneDoses = useMemo(
    () =>
      doses.filter(
        (d) =>
          d.status === 'administered' ||
          d.status === 'refused' ||
          d.status === 'delayed' ||
          d.status === 'not_given' ||
          d.status === 'missed',
      ),
    [doses],
  );
  const pendingDose = useMemo(() => doses.find((d) => d.id === confirmId) ?? null, [doses, confirmId]);

  const filteredDoses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return doses.filter((d) => {
      const matchesStatus = statusFilter === 'all' || d.status === statusFilter;
      const matchesQuery =
        !q ||
        d.residentName.toLowerCase().includes(q) ||
        d.medication.toLowerCase().includes(q) ||
        d.room.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [doses, searchQuery, statusFilter]);

  const activeQueue = useMemo(() => {
    const order: Record<string, number> = {
      overdue: 0,
      due: 1,
      upcoming: 2,
      delayed: 3,
      administered: 4,
      refused: 5,
      not_given: 6,
      missed: 7,
    };
    return [...filteredDoses]
      .filter((d) => d.status !== 'administered' && d.status !== 'refused')
      .sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));
  }, [filteredDoses]);

  const completedQueue = useMemo(
    () => filteredDoses.filter((d) => d.status === 'administered' || d.status === 'refused'),
    [filteredDoses],
  );

  const filteredResidents = useMemo(() => {
    const q = residentSearch.trim().toLowerCase();
    return residents.filter((r) => {
      const matchesStatus =
        residentStatusFilter === 'all' || r.residentStatus === residentStatusFilter;
      const matchesQuery =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.maskedHealthId.toLowerCase().includes(q) ||
        r.roomBed.toLowerCase().includes(q) ||
        r.assignedCaregiver.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [residents, residentSearch, residentStatusFilter]);

  const combinedAlerts: NurseAlertItem[] = useMemo(() => {
    const doseAlerts: NurseAlertItem[] = doses
      .filter((d) => d.status === 'overdue' || d.status === 'due' || d.status === 'refused')
      .map((d) => {
        const residentMeta = residents.find((r) => r.name === d.residentName);
        const category: NurseAlertCategory =
          d.status === 'overdue' ? 'overdue' : d.status === 'due' ? 'due' : 'refused';
        return {
          id: `dose-alert-${d.id}`,
          doseId: d.id,
          category,
          title:
            d.status === 'overdue'
              ? 'Overdue Medication Alert'
              : d.status === 'due'
                ? 'Due Medication Reminder'
                : 'Refused Dose Follow-up',
          residentName: d.residentName,
          maskedHealthId: residentMeta?.maskedHealthId ?? 'CD-****-****',
          roomBed: residentMeta?.roomBed ?? d.room,
          medication: `${d.medication} · ${d.dose}`,
          timestamp: d.scheduledTime,
          alertStatus:
            d.status === 'due'
              ? 'Scheduled Reminder'
              : d.status === 'refused'
                ? 'Follow-up Required'
                : 'Open',
          note:
            d.status === 'overdue'
              ? 'Past scheduled administration window and awaiting staff review.'
              : d.status === 'due'
                ? 'Within active scheduled administration window.'
                : 'Resident declined scheduled dose; logged for shift follow-up.',
        };
      });

    return [...doseAlerts, ...alerts];
  }, [doses, residents, alerts]);

  const filteredAlerts = useMemo(() => {
    if (alertFilter === 'all') return combinedAlerts;
    return combinedAlerts.filter((a) => a.category === alertFilter);
  }, [combinedAlerts, alertFilter]);

  const handleRecord = (id: string) => {
    setActionError(null);
    setActionSuccess(null);
    setConfirmId(id);
  };
  const handleCloseConfirm = () => {
    if (submitting) return;
    setActionError(null);
    setConfirmId(null);
  };

  const handleConfirm = async (payload: {
    status: 'administered' | 'refused' | 'delayed' | 'not_given';
    operationalNotes?: string;
  }) => {
    if (!confirmId || submitting) return;
    setActionError(null);
    setActionSuccess(null);
    setSubmitting(true);
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Authentication required');
      const res = await fetch(`${getApiBaseUrl()}/api/nurse/mar/${confirmId}/events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: payload.status,
          operationalNotes: payload.operationalNotes,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(body?.message || `Failed to record medication event (${res.status})`);
      }
      setConfirmId(null);
      setActionSuccess(`Medication event (${payload.status.replace('_', ' ')}) saved.`);
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to record medication event');
    } finally {
      setSubmitting(false);
    }
  };

  return {
    loading,
    error,
    actionError,
    actionSuccess,
    setActionSuccess,
    submitting,
    refresh,
    organizationName,
    doses,
    filteredDoses,
    activeQueue,
    completedQueue,
    overdueDoses,
    dueDoses,
    upcomingDoses,
    doneDoses,
    administeredDoses,
    refusedDoses,
    pendingDose,
    confirmId,
    activeSection,
    setActiveSection,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    residents,
    filteredResidents,
    residentSearch,
    setResidentSearch,
    residentStatusFilter,
    setResidentStatusFilter,
    residentPage,
    setResidentPage,
    alerts: combinedAlerts,
    filteredAlerts,
    alertFilter,
    setAlertFilter,
    shifts,
    activeShift,
    shiftStartHoursIst,
    shiftSchedule: shifts.map((s) => ({
      id: s.id,
      windowLabel: s.shiftName,
      timeRange: s.timeRange,
      assignedUnit: s.assignedUnit,
      status: s.status === 'on_shift' ? 'Active' : s.status,
    })),
    inventory,
    handleRecord,
    handleConfirm,
    handleCloseConfirm,
  };
}

export type NurseWorkspaceState = ReturnType<typeof useNurseWorkspaceState>;

const NurseWorkspaceContext = createContext<NurseWorkspaceState | null>(null);

export function NurseWorkspaceProvider({ children }: { children: ReactNode }) {
  const value = useNurseWorkspaceState();
  return createElement(NurseWorkspaceContext.Provider, { value }, children);
}

export function useNurseWorkspace(): NurseWorkspaceState {
  const ctx = useContext(NurseWorkspaceContext);
  if (!ctx) {
    throw new Error('useNurseWorkspace must be used within a NurseWorkspaceProvider');
  }
  return ctx;
}
