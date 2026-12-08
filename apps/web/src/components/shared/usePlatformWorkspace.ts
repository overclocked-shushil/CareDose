'use client';

import { createContext, createElement, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  INITIAL_PLATFORM_CONFIG_PLACEHOLDER,
  PLATFORM_AUDIT_LOGS_PLACEHOLDERS,
  PLATFORM_JOB_QUEUES_PLACEHOLDERS,
  PLATFORM_MONITORING_METRICS,
  PLATFORM_NOTIFICATION_SERVICES_PLACEHOLDERS,
  PLATFORM_SERVICES_PLACEHOLDERS,
  PLATFORM_TENANTS_PLACEHOLDERS,
  type PlatformAuditCategory,
  type PlatformAuditEventItem,
  type PlatformAuditOutcome,
  type PlatformConfigState,
  type PlatformServiceCategory,
  type PlatformServiceItem,
  type PlatformServiceStatus,
} from './workspace-data';

export type PlatformSection = 'tenants' | 'admins' | 'monitoring' | 'audit' | 'config';

const AUDIT_PAGE_SIZE = 5;

function usePlatformWorkspaceState() {
  const [activeSection, setActiveSection] = useState<PlatformSection>('tenants');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending'>('all');

  // Platform Monitoring state
  const [services, setServices] = useState<PlatformServiceItem[]>(PLATFORM_SERVICES_PLACEHOLDERS);
  const [monitoringSearch, setMonitoringSearch] = useState('');
  const [monitoringStatusFilter, setMonitoringStatusFilter] = useState<
    'all' | PlatformServiceStatus
  >('all');
  const [monitoringCategoryFilter, setMonitoringCategoryFilter] = useState<
    'all' | PlatformServiceCategory
  >('all');
  const [monitoringDateFilter, setMonitoringDateFilter] = useState('');
  const [monitoringLastRefreshed, setMonitoringLastRefreshed] = useState('03 Dec 2026 · 14:30 IST');

  // Audit Log state (append-only, paginated)
  const [auditLogs] = useState<PlatformAuditEventItem[]>(PLATFORM_AUDIT_LOGS_PLACEHOLDERS);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditCategoryFilter, setAuditCategoryFilter] = useState<'all' | PlatformAuditCategory>(
    'all',
  );
  const [auditOutcomeFilter, setAuditOutcomeFilter] = useState<'all' | PlatformAuditOutcome>('all');
  const [auditFromDate, setAuditFromDate] = useState('');
  const [auditToDate, setAuditToDate] = useState('');
  const [auditPage, setAuditPage] = useState(1);

  // Platform Config state (preview-only with unsaved change detection)
  const [savedConfig, setSavedConfig] = useState<PlatformConfigState>(
    INITIAL_PLATFORM_CONFIG_PLACEHOLDER,
  );
  const [draftConfig, setDraftConfig] = useState<PlatformConfigState>(
    INITIAL_PLATFORM_CONFIG_PLACEHOLDER,
  );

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

  const filteredServices = useMemo(() => {
    const q = monitoringSearch.trim().toLowerCase();
    return services.filter((svc) => {
      const matchesStatus =
        monitoringStatusFilter === 'all' || svc.status === monitoringStatusFilter;
      const matchesCategory =
        monitoringCategoryFilter === 'all' || svc.category === monitoringCategoryFilter;
      const matchesDate = !monitoringDateFilter || svc.lastCheckedIso === monitoringDateFilter;
      const matchesQuery =
        !q ||
        svc.service.toLowerCase().includes(q) ||
        svc.description.toLowerCase().includes(q) ||
        svc.category.toLowerCase().includes(q);
      return matchesStatus && matchesCategory && matchesDate && matchesQuery;
    });
  }, [
    services,
    monitoringSearch,
    monitoringStatusFilter,
    monitoringCategoryFilter,
    monitoringDateFilter,
  ]);

  const refreshMonitoringPreview = () => {
    const nowLabel = new Date().toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    setMonitoringLastRefreshed(`Today · ${nowLabel} IST (Preview)`);
    setServices((prev) =>
      prev.map((s) => ({
        ...s,
        lastChecked: `Today · ${nowLabel} IST`,
      })),
    );
  };

  const auditSummary = useMemo(() => {
    return {
      total: auditLogs.length,
      administrative: auditLogs.filter((a) => a.category === 'Administrative Events').length,
      authentication: auditLogs.filter((a) => a.category === 'Authentication Events').length,
      security: auditLogs.filter((a) => a.category === 'Security Events').length,
      failedAttempts: auditLogs.filter((a) => a.outcome !== 'Success').length,
    };
  }, [auditLogs]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((evt) => {
      const matchesCategory =
        auditCategoryFilter === 'all' || evt.category === auditCategoryFilter;
      const matchesOutcome = auditOutcomeFilter === 'all' || evt.outcome === auditOutcomeFilter;
      const matchesFrom = !auditFromDate || evt.isoDate >= auditFromDate;
      const matchesTo = !auditToDate || evt.isoDate <= auditToDate;
      const matchesQuery =
        !q ||
        evt.eventId.toLowerCase().includes(q) ||
        evt.actor.toLowerCase().includes(q) ||
        (evt.organizationId?.toLowerCase().includes(q) ?? false) ||
        evt.eventType.toLowerCase().includes(q);
      return matchesCategory && matchesOutcome && matchesFrom && matchesTo && matchesQuery;
    });
  }, [
    auditLogs,
    auditSearch,
    auditCategoryFilter,
    auditOutcomeFilter,
    auditFromDate,
    auditToDate,
  ]);

  const auditTotalPages = Math.max(1, Math.ceil(filteredAuditLogs.length / AUDIT_PAGE_SIZE));
  const safeAuditPage = Math.min(auditPage, auditTotalPages);
  const paginatedAuditLogs = useMemo(() => {
    const start = (safeAuditPage - 1) * AUDIT_PAGE_SIZE;
    return filteredAuditLogs.slice(start, start + AUDIT_PAGE_SIZE);
  }, [filteredAuditLogs, safeAuditPage]);

  const clearAuditFilters = () => {
    setAuditSearch('');
    setAuditCategoryFilter('all');
    setAuditOutcomeFilter('all');
    setAuditFromDate('');
    setAuditToDate('');
    setAuditPage(1);
  };

  const hasUnsavedConfigChanges = useMemo(
    () => JSON.stringify(savedConfig) !== JSON.stringify(draftConfig),
    [savedConfig, draftConfig],
  );

  const saveConfigPreview = () => {
    setSavedConfig({
      ...draftConfig,
      lastUpdated: `Today · Session Preview`,
    });
    setDraftConfig((prev) => ({
      ...prev,
      lastUpdated: `Today · Session Preview`,
    }));
  };

  const cancelConfigChanges = () => {
    setDraftConfig(savedConfig);
  };

  return {
    activeSection,
    setActiveSection,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    filteredTenants,
    activeOrganizationsCount: PLATFORM_TENANTS_PLACEHOLDERS.filter((t) => t.status === 'active')
      .length,
    monitoringMetrics: PLATFORM_MONITORING_METRICS,
    services,
    filteredServices,
    monitoringSearch,
    setMonitoringSearch,
    monitoringStatusFilter,
    setMonitoringStatusFilter,
    monitoringCategoryFilter,
    setMonitoringCategoryFilter,
    monitoringDateFilter,
    setMonitoringDateFilter,
    monitoringLastRefreshed,
    refreshMonitoringPreview,
    jobQueues: PLATFORM_JOB_QUEUES_PLACEHOLDERS,
    notificationServices: PLATFORM_NOTIFICATION_SERVICES_PLACEHOLDERS,
    auditLogs,
    auditSummary,
    filteredAuditLogs,
    paginatedAuditLogs,
    auditPage: safeAuditPage,
    auditTotalPages,
    setAuditPage,
    auditSearch,
    setAuditSearch,
    auditCategoryFilter,
    setAuditCategoryFilter,
    auditOutcomeFilter,
    setAuditOutcomeFilter,
    auditFromDate,
    setAuditFromDate,
    auditToDate,
    setAuditToDate,
    clearAuditFilters,
    savedConfig,
    draftConfig,
    setDraftConfig,
    hasUnsavedConfigChanges,
    saveConfigPreview,
    cancelConfigChanges,
  };
}

export type PlatformWorkspaceState = ReturnType<typeof usePlatformWorkspaceState>;

const PlatformWorkspaceContext = createContext<PlatformWorkspaceState | null>(null);

export function PlatformWorkspaceProvider({ children }: { children: ReactNode }) {
  const value = usePlatformWorkspaceState();
  return createElement(PlatformWorkspaceContext.Provider, { value }, children);
}

export function usePlatformWorkspace(): PlatformWorkspaceState {
  const ctx = useContext(PlatformWorkspaceContext);
  if (!ctx) {
    throw new Error('usePlatformWorkspace must be used within a PlatformWorkspaceProvider');
  }
  return ctx;
}
