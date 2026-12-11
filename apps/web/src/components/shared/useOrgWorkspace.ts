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
  OrgAlertCategory,
  OrgAlertItem,
  OrgInventoryDetailItem,
  OrgShiftSlotItem,
  OrgStaffMemberItem,
} from './workspace-data';

export type OrgSection =
  | 'overview'
  | 'patients'
  | 'nurses'
  | 'medications'
  | 'staff'
  | 'inventory'
  | 'alerts';

export interface OrgDashboardKpis {
  totalResidents: number;
  activeMedications: number;
  overdueDoses: number;
  administeredToday: number;
  lowStockAlerts: number;
  adherenceRate: number | null;
}

export interface OrgDashboardResident {
  id: string;
  maskedHealthId: string;
  name: string;
  room: string;
  activeMeds: number;
  lastCheck: string;
  status: DoseStatus;
}

export interface OrgDashboardShiftSummary {
  id: string;
  role: string;
  assignedUnit: string;
  shift: string;
  status: 'Active' | 'Upcoming' | 'Unassigned' | 'Completed';
}

export interface OrgDashboardInventorySummary {
  id: string;
  item: string;
  stockLevel: string;
  alertState: 'OK' | 'Low' | 'Reorder';
}

export interface OrgAlertSummary {
  totalOpen: number;
  inventoryAlerts: number;
  shiftCoverageAlerts: number;
  roundFollowUpAlerts: number;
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

function formatTimestamp(iso: string | null | undefined, timeZone?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timeZone || 'Asia/Kolkata',
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

function mapApiShiftStatus(status: string): OrgShiftSlotItem['status'] {
  if (status === 'on_shift') return 'On Shift';
  if (status === 'unassigned') return 'Unassigned';
  if (status === 'completed') return 'Completed' as OrgShiftSlotItem['status'];
  return 'Upcoming';
}

function useOrgWorkspaceState() {
  const [activeSection, setActiveSection] = useState<OrgSection>('overview');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [timezone, setTimezone] = useState<string>('Asia/Kolkata');

  // Dashboard state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DoseStatus>('all');
  const [kpis, setKpis] = useState<OrgDashboardKpis | null>(null);
  const [residents, setResidents] = useState<OrgDashboardResident[]>([]);
  const [staffShifts, setStaffShifts] = useState<OrgDashboardShiftSummary[]>([]);
  const [dashboardInventory, setDashboardInventory] = useState<OrgDashboardInventorySummary[]>([]);

  // Staff & Shifts state
  const [staffMembers, setStaffMembers] = useState<OrgStaffMemberItem[]>([]);
  const [shiftSlots, setShiftSlots] = useState<OrgShiftSlotItem[]>([]);
  const [staffSearch, setStaffSearch] = useState('');
  const [staffStatusFilter, setStaffStatusFilter] = useState<'all' | 'Active' | 'Inactive'>('all');

  // Inventory state
  const [inventoryItems, setInventoryItems] = useState<OrgInventoryDetailItem[]>([]);
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryAlertFilter, setInventoryAlertFilter] = useState<'all' | 'OK' | 'Low' | 'Reorder'>(
    'all',
  );

  // Alerts state
  const [orgAlerts, setOrgAlerts] = useState<OrgAlertItem[]>([]);
  const [alertSummary, setAlertSummary] = useState<OrgAlertSummary>({
    totalOpen: 0,
    inventoryAlerts: 0,
    shiftCoverageAlerts: 0,
    roundFollowUpAlerts: 0,
  });
  const [alertCategoryFilter, setAlertCategoryFilter] = useState<'all' | OrgAlertCategory>('all');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getAccessToken();
      if (!token) {
        setError('Authentication session required to load organization workspace.');
        setLoading(false);
        return;
      }

      const headers = { Authorization: `Bearer ${token}` };
      const base = getApiBaseUrl();

      const [dashRes, invRes, alertRes, staffRes, shiftsRes] = await Promise.all([
        fetch(`${base}/api/org/dashboard`, { headers, cache: 'no-store' }),
        fetch(`${base}/api/org/inventory`, { headers, cache: 'no-store' }),
        fetch(`${base}/api/org/alerts`, { headers, cache: 'no-store' }),
        fetch(`${base}/api/staff?pageSize=50`, { headers, cache: 'no-store' }),
        fetch(`${base}/api/org/shifts`, { headers, cache: 'no-store' }),
      ]);

      const failed = [dashRes, invRes, alertRes, staffRes, shiftsRes].find((r) => !r.ok);
      if (failed) {
        const errBody = (await failed.json().catch(() => null)) as { message?: string } | null;
        throw new Error(errBody?.message || `Unable to load organization data (${failed.status})`);
      }

      const [dashJson, invJson, alertJson, staffJson, shiftsJson] = await Promise.all([
        dashRes.json(),
        invRes.json(),
        alertRes.json(),
        staffRes.json(),
        shiftsRes.json(),
      ]);

      const orgTz = (dashJson.timezone as string | undefined) || 'Asia/Kolkata';
      setTimezone(orgTz);

      setKpis(dashJson.kpis ?? null);
      setResidents(
        ((dashJson.residents ?? []) as Array<{
          id: string;
          maskedHealthId: string;
          name: string;
          room: string;
          activeMeds: number;
          lastCheck: string | null;
          status: DoseStatus;
        }>).map((r) => ({
          ...r,
          lastCheck: formatTimestamp(r.lastCheck, orgTz),
        })),
      );
      setStaffShifts(dashJson.staffShifts ?? []);
      setDashboardInventory(dashJson.inventory ?? []);

      setInventoryItems(
        ((invJson.items ?? []) as Array<{
          id: string;
          itemName: string;
          category: string;
          strengthFormulation?: string | null;
          unit: string;
          storageUnit: string;
          currentStock: number;
          reorderThreshold: number;
          alertState: 'OK' | 'Low' | 'Reorder';
          batchNumber?: string | null;
          expiryDate?: string | null;
          lastUpdated: string;
        }>).map((item) => ({
          ...item,
          lastUpdated: formatTimestamp(item.lastUpdated, orgTz),
        })),
      );

      setAlertSummary(
        alertJson.summary ?? {
          totalOpen: 0,
          inventoryAlerts: 0,
          shiftCoverageAlerts: 0,
          roundFollowUpAlerts: 0,
        },
      );
      setOrgAlerts(
        ((alertJson.items ?? []) as Array<{
          id: string;
          title: string;
          category: OrgAlertCategory;
          targetReference: string;
          detail: string;
          severity: 'primary' | 'warning' | 'error';
          status: string;
          createdAt: string;
        }>).map((a) => ({
          id: a.id,
          title: a.title,
          category: a.category,
          targetReference: a.targetReference,
          detail: a.detail,
          severity: a.severity,
          status:
            a.status === 'resolved'
              ? ('Resolved' as OrgAlertItem['status'])
              : a.status === 'follow_up_required'
                ? 'Follow-up Required'
                : 'Open',
          timestamp: formatTimestamp(a.createdAt, orgTz),
        })),
      );

      setStaffMembers(
        ((staffJson.items ?? []) as Array<{
          id: string;
          userId?: string;
          fullName: string;
          staffRole: string;
          employmentStatus: string;
          assignedShift: string;
          dutyStatus?: OrgStaffMemberItem['dutyStatus'];
        }>).map((item) => ({
          id: item.userId || item.id,
          name: item.fullName,
          role:
            item.staffRole === 'registered_nurse'
              ? 'Nurse / Caregiver'
              : item.staffRole === 'senior_nurse'
                ? 'Senior Caregiver'
                : item.staffRole === 'shift_coordinator'
                  ? 'Shift Coordinator'
                  : 'Care Aide',
          assignedUnit: 'Facility Care',
          shiftWindow: item.assignedShift || 'Unassigned',
          dutyStatus: item.dutyStatus ?? 'Unassigned',
          staffStatus: item.employmentStatus === 'active' ? 'Active' : 'Inactive',
        })),
      );

      setShiftSlots(
        ((shiftsJson.shifts ?? []) as Array<{
          id: string;
          shiftName: string;
          shiftDate: string;
          timeRange: string;
          assignedUnit: string;
          assignedStaff: string | null;
          status: string;
        }>).map((s) => ({
          id: s.id,
          shiftName: `${s.shiftName} (${s.shiftDate})`,
          timeRange: s.timeRange,
          assignedUnit: s.assignedUnit,
          assignedStaff: s.assignedStaff,
          status: mapApiShiftStatus(s.status),
        })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load organization workspace');
      setKpis(null);
      setResidents([]);
      setStaffShifts([]);
      setDashboardInventory([]);
      setInventoryItems([]);
      setOrgAlerts([]);
      setStaffMembers([]);
      setShiftSlots([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const adjustInventoryStock = useCallback(
    async (
      itemId: string,
      payload: {
        newStock: number;
        movementType: 'restock' | 'dispensed' | 'adjustment' | 'expired';
        note?: string;
      },
    ) => {
      const token = await getAccessToken();
      if (!token) throw new Error('Authentication required');
      const res = await fetch(`${getApiBaseUrl()}/api/org/inventory/${itemId}/adjust`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(body?.message || `Failed to update stock (${res.status})`);
      }
      await refresh();
    },
    [refresh],
  );

  const createInventoryItem = useCallback(
    async (payload: {
      itemName: string;
      category: string;
      unit: string;
      storageUnit: string;
      currentStock: number;
      reorderThreshold: number;
    }) => {
      const token = await getAccessToken();
      if (!token) throw new Error('Authentication required');
      const res = await fetch(`${getApiBaseUrl()}/api/org/inventory`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(body?.message || `Failed to create inventory item (${res.status})`);
      }
      await refresh();
    },
    [refresh],
  );

  const bulkCreateInventoryItems = useCallback(
    async (
      items: Array<{
        itemName: string;
        category: string;
        strengthFormulation?: string;
        storageUnit: string;
        currentStock: number;
        unit: string;
        reorderThreshold: number;
        batchNumber?: string;
        expiryDate?: string;
      }>,
    ): Promise<{ createdCount: number }> => {
      const token = await getAccessToken();
      if (!token) throw new Error('Authentication required');
      const res = await fetch(`${getApiBaseUrl()}/api/org/inventory/bulk`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ items }),
      });
      const body = (await res.json().catch(() => null)) as {
        createdCount?: number;
        message?: string;
      } | null;
      if (!res.ok) {
        throw new Error(body?.message || `Bulk inventory creation failed (${res.status})`);
      }
      await refresh();
      return { createdCount: body?.createdCount ?? items.length };
    },
    [refresh],
  );

  const resolveAlert = useCallback(
    async (alertId: string) => {
      const token = await getAccessToken();
      if (!token) throw new Error('Authentication required');
      const res = await fetch(`${getApiBaseUrl()}/api/org/alerts/${alertId}/resolve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(body?.message || `Failed to resolve alert (${res.status})`);
      }
      await refresh();
    },
    [refresh],
  );

  const acknowledgeAlert = useCallback(
    async (alertId: string) => {
      const token = await getAccessToken();
      if (!token) throw new Error('Authentication required');
      const res = await fetch(`${getApiBaseUrl()}/api/org/alerts/${alertId}/acknowledge`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(body?.message || `Failed to acknowledge alert (${res.status})`);
      }
      await refresh();
    },
    [refresh],
  );

  const createShiftAssignment = useCallback(
    async (payload: {
      shiftName: string;
      shiftWindow: 'morning_afternoon' | 'afternoon_night' | 'night_morning';
      shiftDate: string;
      timeRange: string;
      assignedUnit: string;
      staffUserId?: string | null;
    }) => {
      const token = await getAccessToken();
      if (!token) throw new Error('Authentication required');
      const res = await fetch(`${getApiBaseUrl()}/api/org/shifts`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(body?.message || `Failed to create shift assignment (${res.status})`);
      }
      await refresh();
    },
    [refresh],
  );

  const filteredResidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return residents.filter((r) => {
      const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
      const matchesQuery =
        !q || r.name.toLowerCase().includes(q) || r.room.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [residents, searchQuery, statusFilter]);

  const staffSummary = useMemo(() => {
    return {
      totalStaff: staffMembers.length,
      activeStaff: staffMembers.filter((s) => s.staffStatus === 'Active').length,
      onShift: staffMembers.filter((s) => s.dutyStatus === 'On Shift').length,
      upcomingShifts:
        shiftSlots.length > 0
          ? shiftSlots.filter((s) => s.status === 'Upcoming').length
          : staffMembers.filter((s) => s.dutyStatus === 'Upcoming').length,
      unassignedShifts:
        shiftSlots.length > 0
          ? shiftSlots.filter((s) => s.status === 'Unassigned').length
          : staffMembers.filter((s) => s.dutyStatus === 'Unassigned').length,
    };
  }, [staffMembers, shiftSlots]);

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    return staffMembers.filter((s) => {
      const matchesStatus = staffStatusFilter === 'all' || s.staffStatus === staffStatusFilter;
      const matchesQuery =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        s.assignedUnit.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [staffMembers, staffSearch, staffStatusFilter]);

  const inventorySummary = useMemo(() => {
    return {
      total: inventoryItems.length,
      ok: inventoryItems.filter((i) => i.alertState === 'OK').length,
      low: inventoryItems.filter((i) => i.alertState === 'Low').length,
      reorder: inventoryItems.filter((i) => i.alertState === 'Reorder').length,
    };
  }, [inventoryItems]);

  const filteredInventory = useMemo(() => {
    const q = inventorySearch.trim().toLowerCase();
    return inventoryItems.filter((i) => {
      const matchesFilter = inventoryAlertFilter === 'all' || i.alertState === inventoryAlertFilter;
      const matchesQuery =
        !q ||
        i.itemName.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        i.storageUnit.toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [inventoryItems, inventorySearch, inventoryAlertFilter]);

  const filteredAlerts = useMemo(() => {
    if (alertCategoryFilter === 'all') return orgAlerts;
    return orgAlerts.filter((a) => a.category === alertCategoryFilter);
  }, [orgAlerts, alertCategoryFilter]);

  const lowStockCount = inventorySummary.low + inventorySummary.reorder;

  return {
    loading,
    error,
    timezone,
    refresh,
    activeSection,
    setActiveSection,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    kpis,
    filteredResidents,
    staffShifts,
    inventory: dashboardInventory,
    lowStockCount,
    staffMembers,
    filteredStaff,
    shiftSlots,
    staffSummary,
    staffSearch,
    setStaffSearch,
    staffStatusFilter,
    setStaffStatusFilter,
    createShiftAssignment,
    inventoryItems,
    filteredInventory,
    inventorySummary,
    inventorySearch,
    setInventorySearch,
    inventoryAlertFilter,
    setInventoryAlertFilter,
    adjustInventoryStock,
    createInventoryItem,
    bulkCreateInventoryItems,
    orgAlerts,
    alertSummary,
    filteredAlerts,
    alertCategoryFilter,
    setAlertCategoryFilter,
    acknowledgeAlert,
    resolveAlert,
  };
}

export type OrgWorkspaceState = ReturnType<typeof useOrgWorkspaceState>;

const OrgWorkspaceContext = createContext<OrgWorkspaceState | null>(null);

export function OrgWorkspaceProvider({ children }: { children: ReactNode }) {
  const value = useOrgWorkspaceState();
  return createElement(OrgWorkspaceContext.Provider, { value }, children);
}

export function useOrgWorkspace(): OrgWorkspaceState {
  const ctx = useContext(OrgWorkspaceContext);
  if (!ctx) {
    throw new Error('useOrgWorkspace must be used within an OrgWorkspaceProvider');
  }
  return ctx;
}
