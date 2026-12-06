import { Injectable } from '@nestjs/common';
import type {
  HandoverDraft,
  MedicationEventRecord,
  ShiftWindow,
} from '@caredose/shared';

export interface OrgHandoverSettings {
  organizationId: string;
  slmEnabled: boolean;
  familyVisibleUpdates: boolean;
  shiftStartHoursIst: [number, number, number];
}

export interface ResidentShiftSource {
  residentId: string;
  bed: string;
  residentDisplayName: string;
  medicationEvents: MedicationEventRecord[];
  observationNotes: string | null;
}

export interface HandoverAlert {
  id: string;
  organizationId: string;
  type: 'generation_failed' | 'unacknowledged_overdue';
  message: string;
  createdAt: string;
  resolved: boolean;
}

export interface HandoverRepository {
  listDrafts(
    organizationId: string,
    filters?: { shiftWindow?: ShiftWindow; shiftDate?: string },
  ): Promise<HandoverDraft[]>;
  getDraftById(organizationId: string, id: string): Promise<HandoverDraft | null>;
  saveDraft(draft: HandoverDraft): Promise<HandoverDraft>;
  supersedeWindowDrafts(
    organizationId: string,
    shiftDate: string,
    shiftWindow: ShiftWindow,
    exceptId: string,
  ): Promise<void>;
  getOrgSettings(organizationId: string): Promise<OrgHandoverSettings>;
  updateOrgSettings(
    organizationId: string,
    patch: Partial<Omit<OrgHandoverSettings, 'organizationId'>>,
  ): Promise<OrgHandoverSettings>;
  listAllOrgSettings(): Promise<OrgHandoverSettings[]>;
  getResidentShiftSources(
    organizationId: string,
    shiftDate: string,
    shiftWindow: ShiftWindow,
  ): Promise<ResidentShiftSource[]>;
  addAlert(alert: HandoverAlert): Promise<HandoverAlert>;
  listAlerts(organizationId: string): Promise<HandoverAlert[]>;
  countAllDrafts(): Promise<number>;
  getGlobalSlmEnabled(): Promise<boolean>;
  setGlobalSlmEnabled(enabled: boolean): Promise<boolean>;
}

const DEFAULT_SETTINGS = (organizationId: string): OrgHandoverSettings => ({
  organizationId,
  slmEnabled: true,
  familyVisibleUpdates: false,
  shiftStartHoursIst: [7, 14, 21],
});

@Injectable()
export class InMemoryHandoverRepository implements HandoverRepository {
  private readonly drafts = new Map<string, HandoverDraft>();
  private readonly settings = new Map<string, OrgHandoverSettings>();
  private readonly alerts: HandoverAlert[] = [];
  private globalSlmEnabled = process.env.SLM_ENABLED !== 'false';

  private readonly seededSources: Record<string, ResidentShiftSource[]> = {
    'org-ananda-blr': [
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
      },
    ],
    'org-seva-mys': [
      {
        residentId: 'res-m1',
        bed: 'Bed 202',
        residentDisplayName: 'Resident D',
        medicationEvents: [
          {
            id: 'med-d-1',
            medicationName: 'Pantoprazole 40mg',
            doseLabel: '1 tablet',
            scheduledAt: '07:30 IST',
            status: 'administered',
          },
        ],
        observationNotes:
          'Resident D slept well overnight, ate full lunch at 12:30, and participated in group reading without any agitation or pain.',
      },
    ],
  };

  constructor() {
    this.settings.set('org-ananda-blr', DEFAULT_SETTINGS('org-ananda-blr'));
    this.settings.set('org-seva-mys', DEFAULT_SETTINGS('org-seva-mys'));
  }

  async listDrafts(
    organizationId: string,
    filters?: { shiftWindow?: ShiftWindow; shiftDate?: string },
  ): Promise<HandoverDraft[]> {
    return Array.from(this.drafts.values())
      .filter((d) => d.organizationId === organizationId)
      .filter((d) => (!filters?.shiftWindow ? true : d.shiftWindow === filters.shiftWindow))
      .filter((d) => (!filters?.shiftDate ? true : d.shiftDate === filters.shiftDate))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getDraftById(organizationId: string, id: string): Promise<HandoverDraft | null> {
    const draft = this.drafts.get(id);
    if (!draft || draft.organizationId !== organizationId) {
      return null;
    }
    return draft;
  }

  async saveDraft(draft: HandoverDraft): Promise<HandoverDraft> {
    this.drafts.set(draft.id, draft);
    return draft;
  }

  async supersedeWindowDrafts(
    organizationId: string,
    shiftDate: string,
    shiftWindow: ShiftWindow,
    exceptId: string,
  ): Promise<void> {
    for (const draft of this.drafts.values()) {
      if (
        draft.organizationId === organizationId &&
        draft.shiftDate === shiftDate &&
        draft.shiftWindow === shiftWindow &&
        draft.id !== exceptId &&
        draft.status !== 'superseded'
      ) {
        this.drafts.set(draft.id, { ...draft, status: 'superseded' });
      }
    }
  }

  async getOrgSettings(organizationId: string): Promise<OrgHandoverSettings> {
    const existing = this.settings.get(organizationId);
    if (existing) {
      return existing;
    }
    const created = DEFAULT_SETTINGS(organizationId);
    this.settings.set(organizationId, created);
    return created;
  }

  async updateOrgSettings(
    organizationId: string,
    patch: Partial<Omit<OrgHandoverSettings, 'organizationId'>>,
  ): Promise<OrgHandoverSettings> {
    const current = await this.getOrgSettings(organizationId);
    const updated: OrgHandoverSettings = { ...current, ...patch, organizationId };
    this.settings.set(organizationId, updated);
    return updated;
  }

  async listAllOrgSettings(): Promise<OrgHandoverSettings[]> {
    return Array.from(this.settings.values());
  }

  async getResidentShiftSources(
    organizationId: string,
    _shiftDate: string,
    _shiftWindow: ShiftWindow,
  ): Promise<ResidentShiftSource[]> {
    return this.seededSources[organizationId] ?? [];
  }

  async addAlert(alert: HandoverAlert): Promise<HandoverAlert> {
    this.alerts.unshift(alert);
    return alert;
  }

  async listAlerts(organizationId: string): Promise<HandoverAlert[]> {
    return this.alerts.filter((a) => a.organizationId === organizationId);
  }

  async countAllDrafts(): Promise<number> {
    return this.drafts.size;
  }

  async getGlobalSlmEnabled(): Promise<boolean> {
    return this.globalSlmEnabled;
  }

  async setGlobalSlmEnabled(enabled: boolean): Promise<boolean> {
    this.globalSlmEnabled = enabled;
    return this.globalSlmEnabled;
  }
}
