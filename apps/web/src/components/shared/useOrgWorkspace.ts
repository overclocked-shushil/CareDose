'use client';

import { useMemo, useState } from 'react';
import {
  ORG_INVENTORY_PLACEHOLDERS,
  ORG_RESIDENTS_PLACEHOLDERS,
  ORG_STAFF_SHIFTS,
  type DoseStatus,
} from './workspace-data';

export type OrgSection = 'overview' | 'staff' | 'inventory' | 'alerts';

export function useOrgWorkspace() {
  const [activeSection, setActiveSection] = useState<OrgSection>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DoseStatus>('all');

  const filteredResidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ORG_RESIDENTS_PLACEHOLDERS.filter((r) => {
      const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
      const matchesQuery =
        !q || r.name.toLowerCase().includes(q) || r.room.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [searchQuery, statusFilter]);

  const lowStockCount = ORG_INVENTORY_PLACEHOLDERS.filter((i) => i.alertState !== 'OK').length;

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
  };
}
