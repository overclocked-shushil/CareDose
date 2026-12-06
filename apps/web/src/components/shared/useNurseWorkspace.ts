'use client';

import { createContext, createElement, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  NURSE_EXTRA_ALERTS,
  NURSE_PLACEHOLDER_DOSES,
  NURSE_PLACEHOLDER_RESIDENTS,
  NURSE_SHIFT_SCHEDULE,
  type DoseItem,
  type DoseStatus,
  type NurseAlertCategory,
  type NurseAlertItem,
  type NurseResidentCareStatus,
  type NurseResidentItem,
} from './workspace-data';

export type NurseSection = 'mar' | 'handover' | 'residents' | 'shift' | 'alerts';

function useNurseWorkspaceState() {
  const [doses, setDoses] = useState<DoseItem[]>(NURSE_PLACEHOLDER_DOSES);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NurseSection>('mar');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DoseStatus>('all');

  // Residents page filters
  const [residentSearch, setResidentSearch] = useState('');
  const [residentStatusFilter, setResidentStatusFilter] = useState<
    'all' | NurseResidentCareStatus
  >('all');

  // Alerts page filter
  const [alertFilter, setAlertFilter] = useState<'all' | NurseAlertCategory>('all');

  const pendingDose = useMemo(
    () => doses.find((d) => d.id === confirmId) ?? null,
    [doses, confirmId],
  );

  const overdueDoses = useMemo(() => doses.filter((d) => d.status === 'overdue'), [doses]);
  const dueDoses = useMemo(() => doses.filter((d) => d.status === 'due'), [doses]);
  const upcomingDoses = useMemo(() => doses.filter((d) => d.status === 'upcoming'), [doses]);
  const doneDoses = useMemo(
    () => doses.filter((d) => d.status === 'administered' || d.status === 'refused'),
    [doses],
  );
  const administeredDoses = useMemo(
    () => doses.filter((d) => d.status === 'administered'),
    [doses],
  );
  const refusedDoses = useMemo(() => doses.filter((d) => d.status === 'refused'), [doses]);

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
    const order: Record<DoseStatus, number> = {
      overdue: 0,
      due: 1,
      upcoming: 2,
      administered: 3,
      refused: 4,
    };
    return [...filteredDoses]
      .filter((d) => d.status !== 'administered' && d.status !== 'refused')
      .sort((a, b) => order[a.status] - order[b.status]);
  }, [filteredDoses]);

  const completedQueue = useMemo(
    () => filteredDoses.filter((d) => d.status === 'administered' || d.status === 'refused'),
    [filteredDoses],
  );

  const residents: NurseResidentItem[] = useMemo(() => {
    return NURSE_PLACEHOLDER_RESIDENTS.map((resident, idx) => {
      const matchingDose = doses[idx];
      if (!matchingDose) return resident;
      const derivedStatus: NurseResidentCareStatus =
        matchingDose.status === 'overdue' || matchingDose.status === 'refused'
          ? 'Follow-up Needed'
          : matchingDose.status === 'due'
            ? 'Active Care'
            : 'Routine Monitoring';
      return {
        ...resident,
        doseStatus: matchingDose.status,
        residentStatus: derivedStatus,
      };
    });
  }, [doses]);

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

  const alerts: NurseAlertItem[] = useMemo(() => {
    const doseAlerts: NurseAlertItem[] = doses
      .filter((d) => d.status === 'overdue' || d.status === 'due' || d.status === 'refused')
      .map((d) => {
        const residentMeta = NURSE_PLACEHOLDER_RESIDENTS.find((r) => r.name === d.residentName);
        const category: NurseAlertCategory =
          d.status === 'overdue' ? 'overdue' : d.status === 'due' ? 'due' : 'refused';
        const title =
          d.status === 'overdue'
            ? 'Overdue Medication Alert'
            : d.status === 'due'
              ? 'Due Medication Reminder'
              : 'Refused Dose Follow-up';
        const alertStatus =
          d.status === 'due'
            ? 'Scheduled Reminder'
            : d.status === 'refused'
              ? 'Follow-up Required'
              : 'Open';
        const note =
          d.status === 'overdue'
            ? 'Past scheduled administration window and awaiting staff review.'
            : d.status === 'due'
              ? 'Within active scheduled administration window.'
              : 'Resident declined scheduled dose; logged for shift follow-up.';

        return {
          id: `dose-alert-${d.id}`,
          doseId: d.id,
          category,
          title,
          residentName: d.residentName,
          maskedHealthId: residentMeta?.maskedHealthId ?? 'HID-••••-0000',
          roomBed: residentMeta?.roomBed ?? d.room,
          medication: `${d.medication} · ${d.dose}`,
          timestamp: `${d.scheduledTime} Window · Sample Timestamp`,
          alertStatus,
          note,
        };
      });

    return [...doseAlerts, ...NURSE_EXTRA_ALERTS];
  }, [doses]);

  const filteredAlerts = useMemo(() => {
    if (alertFilter === 'all') return alerts;
    return alerts.filter((a) => a.category === alertFilter);
  }, [alerts, alertFilter]);

  const handleRecord = (id: string) => setConfirmId(id);
  const handleCloseConfirm = () => setConfirmId(null);
  const handleConfirm = () => {
    if (confirmId) {
      setDoses((prev) =>
        prev.map((d) => (d.id === confirmId ? { ...d, status: 'administered' as const } : d)),
      );
    }
    setConfirmId(null);
  };

  return {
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
    alerts,
    filteredAlerts,
    alertFilter,
    setAlertFilter,
    shiftSchedule: NURSE_SHIFT_SCHEDULE,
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
