'use client';

import { createContext, createElement, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  FAMILY_ADMIN_HISTORY_PLACEHOLDERS,
  FAMILY_CARE_UPDATES,
  FAMILY_CARE_UPDATES_DETAILED,
  FAMILY_NOTIFICATIONS,
  FAMILY_NOTIFICATIONS_DETAILED,
  FAMILY_SCHEDULE_PLACEHOLDERS,
  FAMILY_VITALS_PLACEHOLDERS,
  type FamilyAdminHistoryItem,
  type FamilyCareUpdateCategory,
  type FamilyCareUpdateItem,
  type FamilyHistoryStatus,
  type FamilyNotificationCategory,
  type FamilyNotificationItem,
} from './workspace-data';

export type FamilySection = 'today' | 'history' | 'updates' | 'alerts';

function useFamilyWorkspaceState() {
  const [activeSection, setActiveSection] = useState<FamilySection>('today');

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

  // Notifications state & filters (client-side preview only)
  const [notificationsDetailed, setNotificationsDetailed] = useState<FamilyNotificationItem[]>(
    FAMILY_NOTIFICATIONS_DETAILED,
  );
  const [notificationReadFilter, setNotificationReadFilter] = useState<'all' | 'unread' | 'read'>(
    'all',
  );
  const [notificationCategoryFilter, setNotificationCategoryFilter] = useState<
    'all' | FamilyNotificationCategory
  >('all');

  const medications = FAMILY_SCHEDULE_PLACEHOLDERS;
  const vitals = FAMILY_VITALS_PLACEHOLDERS;
  const updates = FAMILY_CARE_UPDATES;
  const notifications = FAMILY_NOTIFICATIONS;

  const doneCount = medications.filter((m) => m.status === 'administered').length;
  const upcomingCount = medications.filter((m) => m.status === 'upcoming').length;

  const historyItems: FamilyAdminHistoryItem[] = FAMILY_ADMIN_HISTORY_PLACEHOLDERS;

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

  const careUpdatesDetailed: FamilyCareUpdateItem[] = useMemo(() => {
    return [...FAMILY_CARE_UPDATES_DETAILED].sort((a, b) => b.isoDate.localeCompare(a.isoDate));
  }, []);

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

  const toggleNotificationRead = (id: string) => {
    setNotificationsDetailed((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: !n.read } : n)),
    );
  };

  const markAllNotificationsRead = () => {
    setNotificationsDetailed((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  return {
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
