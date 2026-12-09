'use client';

import { useSyncExternalStore } from 'react';
import {
  canTransitionHandoverStatus,
  type HandoverDraft,
  type ShiftWindow,
} from '@caredose/shared';

export interface OrgHandoverUiSettings {
  slmEnabled: boolean;
  familyVisibleUpdates: boolean;
  shiftStartHoursIst: [number, number, number];
}

export interface PlatformSlmMetrics {
  serviceStatus: 'healthy' | 'degraded';
  circuitState: 'closed' | 'open' | 'half_open';
  requestCount: number;
  fallbackCount: number;
  fallbackRate: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
}

export interface HandoverUiAlert {
  id: string;
  type: 'generation_failed' | 'unacknowledged_overdue';
  message: string;
  createdAt: string;
}

interface HandoverStoreState {
  drafts: HandoverDraft[];
  orgSettings: OrgHandoverUiSettings;
  globalSlmEnabled: boolean;
  alerts: HandoverUiAlert[];
  metrics: PlatformSlmMetrics;
}

let state: HandoverStoreState = {
  drafts: [],
  orgSettings: {
    slmEnabled: true,
    familyVisibleUpdates: false,
    shiftStartHoursIst: [7, 14, 21],
  },
  globalSlmEnabled: true,
  alerts: [],
  metrics: {
    serviceStatus: 'healthy',
    circuitState: 'closed',
    requestCount: 12,
    fallbackCount: 1,
    fallbackRate: 0.0833,
    p50LatencyMs: 185,
    p95LatencyMs: 410,
  },
};

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function getIstDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export const handoverStore = {
  getSnapshot(): HandoverStoreState {
    return state;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  generateDraft(shiftWindow: ShiftWindow, _options?: { slmDown?: boolean }): HandoverDraft {
    const now = new Date().toISOString();
    const shiftDate = getIstDate();

    const newDraft: HandoverDraft = {
      id: `ho_${shiftDate}_${shiftWindow}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      organizationId: '',
      shiftWindow,
      shiftDate,
      status: 'draft',
      entries: [],
      versions: [],
      createdAt: now,
    };

    state = {
      ...state,
      drafts: [newDraft, ...state.drafts],
    };
    emit();
    return newDraft;
  },

  editEntry(
    draftId: string,
    residentId: string,
    observationSummary: string,
    familyVisibleText?: string,
  ): void {
    const now = new Date().toISOString();
    state = {
      ...state,
      drafts: state.drafts.map((draft) => {
        if (draft.id !== draftId) return draft;
        const nextEntries = draft.entries.map((entry) => {
          if (entry.residentId !== residentId) return entry;
          return {
            ...entry,
            observationSummary: observationSummary.trim(),
            humanEdited: true,
            originalAiSummary: entry.originalAiSummary ?? entry.observationSummary ?? undefined,
            ...(familyVisibleText?.trim() ? { familyVisibleText: familyVisibleText.trim() } : {}),
          };
        });
        return {
          ...draft,
          entries: nextEntries,
          versions: [
            ...draft.versions,
            {
              version: draft.versions.length + 1,
              editedBy: 'nurse-1',
              editedByRole: 'nurse_caregiver',
              editedAt: now,
              entries: nextEntries,
              note: `Edited ${residentId}`,
            },
          ],
        };
      }),
    };
    emit();
  },

  reviewDraft(draftId: string): void {
    const now = new Date().toISOString();
    state = {
      ...state,
      drafts: state.drafts.map((draft) => {
        if (draft.id !== draftId || !canTransitionHandoverStatus(draft.status, 'reviewed')) {
          return draft;
        }
        const entriesWithFamily = draft.entries.map((entry) => ({
          ...entry,
          familyVisibleText:
            entry.familyVisibleText ??
            (entry.observationSummary ? entry.observationSummary : undefined),
        }));
        const publish = state.orgSettings.familyVisibleUpdates;
        return {
          ...draft,
          status: 'reviewed',
          entries: entriesWithFamily,
          reviewedBy: 'Outgoing Nurse (Kavya R.)',
          reviewedAt: now,
          ...(publish ? { publishedToFamily: true, publishedAt: now } : {}),
        };
      }),
    };
    emit();
  },

  acknowledgeDraft(draftId: string): void {
    const now = new Date().toISOString();
    state = {
      ...state,
      drafts: state.drafts.map((draft) => {
        if (draft.id !== draftId || !canTransitionHandoverStatus(draft.status, 'acknowledged')) {
          return draft;
        }
        return {
          ...draft,
          status: 'acknowledged',
          acknowledgedBy: 'Incoming Nurse (Rohan M.)',
          acknowledgedAt: now,
        };
      }),
    };
    emit();
  },

  updateOrgSettings(patch: Partial<OrgHandoverUiSettings>): void {
    state = {
      ...state,
      orgSettings: { ...state.orgSettings, ...patch },
    };
    emit();
  },

  setGlobalSlmEnabled(enabled: boolean): void {
    state = {
      ...state,
      globalSlmEnabled: enabled,
    };
    emit();
  },
};

export function useHandoverStore(): HandoverStoreState {
  return useSyncExternalStore(
    handoverStore.subscribe,
    handoverStore.getSnapshot,
    handoverStore.getSnapshot,
  );
}
