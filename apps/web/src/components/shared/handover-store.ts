'use client';

import { useSyncExternalStore } from 'react';
import {
  ATTENTION_MEDICATION_STATUSES,
  SLM_SAFETY_BOUNDARIES,
  canTransitionHandoverStatus,
  findAttentionTerms,
  type HandoverDraft,
  type HandoverEntry,
  type MedicationEventRecord,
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

interface SeedResident {
  residentId: string;
  bed: string;
  residentDisplayName: string;
  medicationEvents: MedicationEventRecord[];
  observationNotes: string | null;
  shortSummary: string | null;
}

const SEED_RESIDENTS: SeedResident[] = [
  {
    residentId: 'res-a',
    bed: 'Bed 101',
    residentDisplayName: 'Resident A',
    medicationEvents: [
      {
        id: 'med-a-1',
        medicationName: 'Metformin 500mg',
        doseLabel: '1 tablet',
        scheduledAt: '08:00 IST',
        status: 'administered',
      },
      {
        id: 'med-a-2',
        medicationName: 'Amlodipine 5mg',
        doseLabel: '1 tablet',
        scheduledAt: '13:00 IST',
        status: 'refused',
        note: 'Resident declined midday tablet after lunch',
      },
    ],
    observationNotes:
      'Resident A walked in the courtyard at 09:30 and ate breakfast well. Reported mild knee pain around 12:15 after sitting for a long time. Refused the 13:00 tablet initially and requested warm water; no fever and no vomiting observed during the shift.',
    shortSummary:
      'Resident A walked at 09:30, ate breakfast well, reported mild knee pain at 12:15, and refused the 13:00 tablet; no fever or vomiting.',
  },
  {
    residentId: 'res-b',
    bed: 'Bed 104',
    residentDisplayName: 'Resident B',
    medicationEvents: [
      {
        id: 'med-b-1',
        medicationName: 'Paracetamol 500mg',
        doseLabel: '1 tablet',
        scheduledAt: '10:00 IST',
        status: 'delayed',
      },
    ],
    observationNotes:
      'Resident B had poor intake at breakfast and felt slight dizziness when standing at 10:30. Assisted back to bed and drank 200 ml water. Temperature checked at 11:00 and rested calmly through the afternoon.',
    shortSummary:
      'Resident B had poor intake at breakfast, slight dizziness at 10:30, drank 200 ml water, and rested calmly after 11:00.',
  },
  {
    residentId: 'res-c',
    bed: 'Bed 108',
    residentDisplayName: 'Resident C',
    medicationEvents: [
      {
        id: 'med-c-1',
        medicationName: 'Atorvastatin 10mg',
        doseLabel: '1 tablet',
        scheduledAt: '08:00 IST',
        status: 'administered',
      },
    ],
    observationNotes: null,
    shortSummary: null,
  },
];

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

  generateDraft(shiftWindow: ShiftWindow, options?: { slmDown?: boolean }): HandoverDraft {
    const slmDown = Boolean(options?.slmDown);
    const slmActive = state.globalSlmEnabled && state.orgSettings.slmEnabled && !slmDown;
    const now = new Date().toISOString();
    const shiftDate = getIstDate();

    const entries: HandoverEntry[] = SEED_RESIDENTS.map((res) => {
      const medAttention = res.medicationEvents
        .filter((ev) => ATTENTION_MEDICATION_STATUSES.includes(ev.status))
        .map((ev) => ev.status);
      const noteAttention = res.observationNotes ? findAttentionTerms(res.observationNotes) : [];
      const attentionKeywords = Array.from(new Set([...noteAttention, ...medAttention]));

      if (!res.observationNotes) {
        return {
          residentId: res.residentId,
          bed: res.bed,
          residentDisplayName: res.residentDisplayName,
          medicationEvents: res.medicationEvents,
          observationSummary: null,
          originalObservations: null,
          attentionKeywords,
          humanEdited: false,
        };
      }

      const validated = slmActive;
      const summary = slmActive && res.shortSummary ? res.shortSummary : res.observationNotes;
      return {
        residentId: res.residentId,
        bed: res.bed,
        residentDisplayName: res.residentDisplayName,
        medicationEvents: res.medicationEvents,
        observationSummary: summary,
        originalObservations: res.observationNotes,
        attentionKeywords,
        aiMeta: {
          model: SLM_SAFETY_BOUNDARIES.modelId,
          generatedAt: now,
          validated,
          ...(validated ? {} : { fallbackReason: slmDown ? 'slm_unavailable' : 'slm_disabled' }),
          sourceHash: `sha256-${res.residentId}-${shiftDate}`,
        },
        humanEdited: false,
      };
    });

    const newDraft: HandoverDraft = {
      id: `ho_${shiftDate}_${shiftWindow}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      organizationId: 'org-ananda-blr',
      shiftWindow,
      shiftDate,
      status: 'draft',
      entries,
      versions: [
        {
          version: 1,
          editedBy: 'nurse-1',
          editedByRole: 'nurse_caregiver',
          editedAt: now,
          entries,
          note: 'Generated shift handover draft',
        },
      ],
      createdAt: now,
    };

    const updatedDrafts = state.drafts.map((d) =>
      d.shiftDate === shiftDate && d.shiftWindow === shiftWindow && d.status !== 'superseded'
        ? { ...d, status: 'superseded' as const }
        : d,
    );

    const newAlerts = [...state.alerts];
    if (slmDown) {
      newAlerts.unshift({
        id: `alert_gen_${Date.now()}`,
        type: 'generation_failed',
        message: `SLM summarization unavailable for ${shiftWindow} (${shiftDate}); original notes shown.`,
        createdAt: now,
      });
    }

    const reqCount = state.metrics.requestCount + 1;
    const fbCount = state.metrics.fallbackCount + (slmActive ? 0 : 1);

    state = {
      ...state,
      drafts: [newDraft, ...updatedDrafts],
      alerts: newAlerts,
      metrics: {
        ...state.metrics,
        serviceStatus: slmDown ? 'degraded' : 'healthy',
        circuitState: slmDown ? 'open' : 'closed',
        requestCount: reqCount,
        fallbackCount: fbCount,
        fallbackRate: Number((fbCount / reqCount).toFixed(4)),
      },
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
