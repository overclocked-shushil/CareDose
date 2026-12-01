'use client';

import { useMemo, useState } from 'react';
import {
  PLATFORM_MONITORING_METRICS,
  PLATFORM_TENANTS_PLACEHOLDERS,
} from './workspace-data';

export type PlatformSection = 'tenants' | 'monitoring' | 'audit' | 'config';

export function usePlatformWorkspace() {
  const [activeSection, setActiveSection] = useState<PlatformSection>('tenants');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending'>('all');

  const filteredTenants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PLATFORM_TENANTS_PLACEHOLDERS.filter((tenant) => {
      const matchesStatus = statusFilter === 'all' || tenant.status === statusFilter;
      const matchesQuery =
        !q ||
        tenant.name.toLowerCase().includes(q) ||
        tenant.id.toLowerCase().includes(q) ||
        tenant.region.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [searchQuery, statusFilter]);

  return {
    activeSection,
    setActiveSection,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    filteredTenants,
    monitoringMetrics: PLATFORM_MONITORING_METRICS,
  };
}
