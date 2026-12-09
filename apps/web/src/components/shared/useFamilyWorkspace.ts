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
  DoseStatus,
  FamilyAdminHistoryItem,
  FamilyCareUpdateCategory,
  FamilyCareUpdateItem,
  FamilyHistoryStatus,
  FamilyNotificationCategory,
  FamilyNotificationItem,
} from './workspace-data';

export interface FamilyScheduleItem {
  id: string;
  name: string;
  dose: string;
  time: string;
  prescriber: string;
  status: DoseStatus;
}

export interface FamilyVitalItem {
  id?: string;
  label: string;
  value: string;
  time: string;
  note: string;
}

export type FamilySection = 'today' | 'history' | 'updates' | 'alerts';

export interface PatientProfileSummary {
  displayName: string;
  maskedHealthId: string;
  roomBed: string;
  assignedCaregiver: string;
  organizationName: string;
  accessMode: 'self' | 'family_consented';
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

function useFamilyWorkspaceState() {
  const [activeSection, setActiveSection] = useState<FamilySection>('today');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [authorized, setAuthorized] = useState<boolean>(true);
  const [patientProfile, setPatientProfile] = useState<PatientProfileSummary | null>(null);

  const [medications, setMedications] = useState<FamilyScheduleItem[]>([]);
  const [vitals, setVitals] = useState<FamilyVitalItem[]>([]);
  const [updates, setUpdates] = useState<Array<{ id: string; title: string; detail: string; time: string }>>([]);
  const [historyItems, setHistoryItems] = useState<FamilyAdminHistoryItem[]>([]);
  const [careUpdatesDetailed, setCareUpdatesDetailed] = useState<FamilyCareUpdateItem[]>([]);
  const [notificationsDetailed, setNotificationsDetailed] = useState<FamilyNotificationItem[]>([]);

  // Administration History filters
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'all' | FamilyHistoryStatus>('all');
  const [historyFromDate, setHistoryFromDate] = useState('');
  const [historyToDate, setHistoryToDate] = useState('');

  // Care Updates filters
  const [updateSearch, setUpdateSearch] = useState('');
  const [updateCategoryFilter, setUpdateCategoryFilter] = useState<
    'all' | FamilyCareUpdateCategory
  >('all');
  const [updateDateFilter, setUpdateDateFilter] = useState('');

  // Notifications filters
  const [notificationReadFilter, setNotificationReadFilter] = useState<'all' | 'unread' | 'read'>(
    'all',
  );
  const [notificationCategoryFilter, setNotificationCategoryFilter] = useState<
    'all' | FamilyNotificationCategory
  >('all');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getAccessToken();
      if (!token) {
        setError('Authentication session required to load patient records.');
        setLoading(false);
        return;
      }

      const headers = { Authorization: `Bearer ${token}` };
      const base = getApiBaseUrl();

      const [dashRes, histRes, updRes, notifRes] = await Promise.all([
        fetch(`${base}/api/patient/dashboard`, { headers }),
        fetch(`${base}/api/patient/history`, { headers }),
        fetch(`${base}/api/patient/updates`, { headers }),
        fetch(`${base}/api/patient/notifications`, { headers }),
      ]);

      if (!dashRes.ok || !histRes.ok || !updRes.ok || !notifRes.ok) {
        const failed = [dashRes, histRes, updRes, notifRes].find((r) => !r.ok);
        throw new Error(`Unable to load patient portal (${failed?.status ?? 500})`);
      }

      const [dashJson, histJson, updJson, notifJson] = await Promise.all([
        dashRes.json(),
        histRes.json(),
        updRes.json(),
        notifRes.json(),
      ]);

      setAuthorized(Boolean(dashJson.authorized));
      setPatientProfile(dashJson.patient ?? null);
      setMedications(dashJson.medications ?? []);
      setVitals(dashJson.vitals ?? []);
      setUpdates(dashJson.updates ?? []);
      setHistoryItems(histJson.items ?? []);
      setCareUpdatesDetailed(updJson.items ?? []);
      setNotificationsDetailed(notifJson.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load patient portal');
      setMedications([]);
      setVitals([]);
      setUpdates([]);
      setHistoryItems([]);
      setCareUpdatesDetailed([]);
      setNotificationsDetailed([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const doneCount = medications.filter((m) => m.status === 'administered').length;
  const upcomingCount = medications.filter((m) => m.status === 'upcoming').length;

  const notifications = useMemo(
    () =>
      notificationsDetailed.map((n) => ({
        id: n.id,
        title: n.title,
        detail: n.detail,
        message: n.detail,
        time: n.dateTimeLabel,
        read: n.read,
      })),
    [notificationsDetailed],
  );

  const historySummary = useMemo(() => {
    return {
      total: historyItems.length,
      administered: historyItems.filter((i) => i.recordedStatus === 'administered').length,
      delayed: historyItems.filter((i) => i.recordedStatus === 'delayed').length,
      refused: historyItems.filter((i) => i.recordedStatus === 'refused').length,
      notGiven: historyItems.filter((i) => i.recordedStatus === 'not_given').length,
      missed: historyItems.filter((i) => i.recordedStatus === 'missed').length,
    };
  }, [historyItems]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return historyItems.filter((item) => {
      const matchesStatus =
        historyStatusFilter === 'all' || item.recordedStatus === historyStatusFilter;
      const matchesQuery =
        !q ||
        item.medication.toLowerCase().includes(q) ||
        item.recordedBy.toLowerCase().includes(q) ||
        (item.notes?.toLowerCase().includes(q) ?? false);
      const matchesFrom = !historyFromDate || item.isoDate >= historyFromDate;
      const matchesTo = !historyToDate || item.isoDate <= historyToDate;
      return matchesStatus && matchesQuery && matchesFrom && matchesTo;
    });
  }, [historyItems, historySearch, historyStatusFilter, historyFromDate, historyToDate]);

  const clearHistoryFilters = () => {
    setHistorySearch('');
    setHistoryStatusFilter('all');
    setHistoryFromDate('');
    setHistoryToDate('');
  };

  const filteredCareUpdates = useMemo(() => {
    const q = updateSearch.trim().toLowerCase();
    return careUpdatesDetailed.filter((item) => {
      const matchesCategory =
        updateCategoryFilter === 'all' || item.category === updateCategoryFilter;
      const matchesDate = !updateDateFilter || item.isoDate === updateDateFilter;
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.shortDescription.toLowerCase().includes(q) ||
        item.fullDescription.toLowerCase().includes(q);
      return matchesCategory && matchesDate && matchesQuery;
    });
  }, [careUpdatesDetailed, updateSearch, updateCategoryFilter, updateDateFilter]);

  const clearUpdateFilters = () => {
    setUpdateSearch('');
    setUpdateCategoryFilter('all');
    setUpdateDateFilter('');
  };

  const unreadNotificationCount = useMemo(
    () => notificationsDetailed.filter((n) => !n.read).length,
    [notificationsDetailed],
  );

  const filteredNotifications = useMemo(() => {
    return notificationsDetailed.filter((n) => {
      const matchesRead =
        notificationReadFilter === 'all' ||
        (notificationReadFilter === 'unread' ? !n.read : n.read);
      const matchesCategory =
        notificationCategoryFilter === 'all' || n.category === notificationCategoryFilter;
      return matchesRead && matchesCategory;
    });
  }, [notificationsDetailed, notificationReadFilter, notificationCategoryFilter]);

  const toggleNotificationRead = async (id: string) => {
    const target = notificationsDetailed.find((n) => n.id === id);
    if (!target) return;
    const nextRead = !target.read;
    setNotificationsDetailed((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: nextRead } : n)),
    );
    const token = await getAccessToken();
    if (!token) return;
    await fetch(`${getApiBaseUrl()}/api/patient/notifications/${id}/read`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ read: nextRead }),
    }).catch(() => undefined);
  };

  const markAllNotificationsRead = async () => {
    setNotificationsDetailed((prev) => prev.map((n) => ({ ...n, read: true })));
    const token = await getAccessToken();
    if (!token) return;
    await fetch(`${getApiBaseUrl()}/api/patient/notifications/read-all`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => undefined);
  };

  return {
    loading,
    error,
    authorized,
    patientProfile,
    refresh,
    activeSection,
    setActiveSection,
    medications,
    vitals,
    updates,
    notifications,
    doneCount,
    upcomingCount,
    historyItems,
    historySummary,
    filteredHistory,
    historySearch,
    setHistorySearch,
    historyStatusFilter,
    setHistoryStatusFilter,
    historyFromDate,
    setHistoryFromDate,
    historyToDate,
    setHistoryToDate,
    clearHistoryFilters,
    careUpdatesDetailed,
    filteredCareUpdates,
    updateSearch,
    setUpdateSearch,
    updateCategoryFilter,
    setUpdateCategoryFilter,
    updateDateFilter,
    setUpdateDateFilter,
    clearUpdateFilters,
    notificationsDetailed,
    filteredNotifications,
    unreadNotificationCount,
    notificationReadFilter,
    setNotificationReadFilter,
    notificationCategoryFilter,
    setNotificationCategoryFilter,
    toggleNotificationRead,
    markAllNotificationsRead,
  };
}

export type FamilyWorkspaceState = ReturnType<typeof useFamilyWorkspaceState>;

const FamilyWorkspaceContext = createContext<FamilyWorkspaceState | null>(null);

export function FamilyWorkspaceProvider({ children }: { children: ReactNode }) {
  const value = useFamilyWorkspaceState();
  return createElement(FamilyWorkspaceContext.Provider, { value }, children);
}

export function useFamilyWorkspace(): FamilyWorkspaceState {
  const ctx = useContext(FamilyWorkspaceContext);
  if (!ctx) {
    throw new Error('useFamilyWorkspace must be used within a FamilyWorkspaceProvider');
  }
  return ctx;
}
