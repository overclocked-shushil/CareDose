'use client';

import { createContext, createElement, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  ORG_ALERTS_PLACEHOLDERS,
  ORG_INVENTORY_DETAILED_PLACEHOLDERS,
  ORG_INVENTORY_PLACEHOLDERS,
  ORG_RESIDENTS_PLACEHOLDERS,
  ORG_SHIFT_SLOTS_PLACEHOLDERS,
  ORG_STAFF_MEMBERS_PLACEHOLDERS,
  ORG_STAFF_SHIFTS,
  type DoseStatus,
  type OrgAlertCategory,
  type OrgAlertItem,
  type OrgInventoryDetailItem,
  type OrgShiftSlotItem,
  type OrgStaffMemberItem,
} from './workspace-data';

export type OrgSection = 'overview' | 'staff' | 'inventory' | 'alerts';

function useOrgWorkspaceState() {
  const [activeSection, setActiveSection] = useState<OrgSection>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DoseStatus>('all');

  // Staff & Shifts state
  const [staffMembers, setStaffMembers] = useState<OrgStaffMemberItem[]>(
    ORG_STAFF_MEMBERS_PLACEHOLDERS,
  );
  const [shiftSlots] = useState<OrgShiftSlotItem[]>(ORG_SHIFT_SLOTS_PLACEHOLDERS);
  const [staffSearch, setStaffSearch] = useState('');
  const [staffStatusFilter, setStaffStatusFilter] = useState<'all' | 'Active' | 'Inactive'>('all');

  // Inventory state
  const [inventoryItems, setInventoryItems] = useState<OrgInventoryDetailItem[]>(
    ORG_INVENTORY_DETAILED_PLACEHOLDERS,
  );
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryAlertFilter, setInventoryAlertFilter] = useState<'all' | 'OK' | 'Low' | 'Reorder'>(
    'all',
  );

  // Alerts state
  const [orgAlerts] = useState<OrgAlertItem[]>(ORG_ALERTS_PLACEHOLDERS);
  const [alertCategoryFilter, setAlertCategoryFilter] = useState<'all' | OrgAlertCategory>('all');

  const filteredResidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ORG_RESIDENTS_PLACEHOLDERS.filter((r) => {
      const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
      const matchesQuery =
        !q || r.name.toLowerCase().includes(q) || r.room.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [searchQuery, statusFilter]);

  const staffSummary = useMemo(() => {
    return {
      totalStaff: staffMembers.length,
      activeStaff: staffMembers.filter((s) => s.staffStatus === 'Active').length,
      onShift: shiftSlots.filter((s) => s.status === 'On Shift').length,
      upcomingShifts: shiftSlots.filter((s) => s.status === 'Upcoming').length,
      unassignedShifts: shiftSlots.filter((s) => s.status === 'Unassigned').length,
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

  const addPreviewStaffMember = (newMember: Omit<OrgStaffMemberItem, 'id'>) => {
    setStaffMembers((prev) => [
      { ...newMember, id: `staff-preview-${prev.length + 1}` },
      ...prev,
    ]);
  };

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

  const updatePreviewStock = (id: string, nextStock: number) => {
    setInventoryItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const alertState: OrgInventoryDetailItem['alertState'] =
          nextStock < item.reorderThreshold
            ? 'Reorder'
            : nextStock <= item.reorderThreshold + 10
              ? 'Low'
              : 'OK';
        return {
          ...item,
          currentStock: nextStock,
          alertState,
          lastUpdated: 'Session Preview',
        };
      }),
    );
  };

  const filteredAlerts = useMemo(() => {
    if (alertCategoryFilter === 'all') return orgAlerts;
    return orgAlerts.filter((a) => a.category === alertCategoryFilter);
  }, [orgAlerts, alertCategoryFilter]);

  const lowStockCount = inventorySummary.low + inventorySummary.reorder;

  return {
    activeSection,
    setActiveSection,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    filteredResidents,
    staffShifts: ORG_STAFF_SHIFTS,
    inventory: ORG_INVENTORY_PLACEHOLDERS,
    lowStockCount,
    staffMembers,
    filteredStaff,
    shiftSlots,
    staffSummary,
    staffSearch,
    setStaffSearch,
    staffStatusFilter,
    setStaffStatusFilter,
    addPreviewStaffMember,
    inventoryItems,
    filteredInventory,
    inventorySummary,
    inventorySearch,
    setInventorySearch,
    inventoryAlertFilter,
    setInventoryAlertFilter,
    updatePreviewStock,
    orgAlerts,
    filteredAlerts,
    alertCategoryFilter,
    setAlertCategoryFilter,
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
