import { MEDICATION_STATUS_VALUES, type MedicationStatus } from './medication-status';
import type { UserRole } from './roles';

export const HANDOVER_STATUS_VALUES = ['draft', 'reviewed', 'acknowledged', 'superseded'] as const;
export type HandoverStatus = (typeof HANDOVER_STATUS_VALUES)[number];

export const SHIFT_WINDOW_VALUES = [
  'morning_afternoon',
  'afternoon_night',
  'night_morning',
] as const;
export type ShiftWindow = (typeof SHIFT_WINDOW_VALUES)[number];

export interface AiSummaryMeta {
  model: string;
  generatedAt: string;
  validated: boolean;
  fallbackReason?: string;
  sourceHash: string;
}

export interface MedicationEventRecord {
  id: string;
  medicationName: string;
  doseLabel: string;
  scheduledAt: string;
  recordedAt?: string;
  recordedBy?: string;
  status: MedicationStatus;
  note?: string;
}

export interface HandoverEntry {
  residentId: string;
  bed: string;
  residentDisplayName: string;
  medicationEvents: MedicationEventRecord[];
  /** AI-generated summary (or original text on fallback), null if no observations recorded */
  observationSummary: string | null;
  /** Always preserved original observation text */
  originalObservations: string | null;
  /** Neutral plain-text attention keywords */
  attentionKeywords: string[];
  aiMeta?: AiSummaryMeta;
  humanEdited: boolean;
  originalAiSummary?: string;
  /** Nurse-approved text for family portal when org enables family visibility */
  familyVisibleText?: string;
}

export interface HandoverVersion {
  version: number;
  editedBy: string;
  editedByRole: UserRole;
  editedAt: string;
  entries: HandoverEntry[];
  note?: string;
}

export interface HandoverDraft {
  id: string;
  organizationId: string;
  shiftWindow: ShiftWindow;
  /** YYYY-MM-DD in Asia/Kolkata */
  shiftDate: string;
  status: HandoverStatus;
  entries: HandoverEntry[];
  versions: HandoverVersion[];
  createdAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  publishedToFamily?: boolean;
  publishedAt?: string;
}

export const AUDIT_EVENT_TYPES = [
  'handover.generated',
  'handover.fallback_used',
  'handover.reviewed',
  'handover.edited',
  'handover.acknowledged',
  'handover.published_to_family',
  'slm.circuit_opened',
  'settings.changed',
] as const;
export type AuditEventType = (typeof AUDIT_EVENT_TYPES)[number];

export interface AuditEvent {
  id: string;
  type: AuditEventType;
  actorId: string;
  actorRole: UserRole;
  organizationId: string;
  resourceId: string;
  timestamp: string;
  sourceHash?: string;
  metadata?: Record<string, string | number | boolean>;
}

const ALLOWED_HANDOVER_TRANSITIONS: Record<HandoverStatus, readonly HandoverStatus[]> = {
  draft: ['reviewed', 'superseded'],
  reviewed: ['acknowledged', 'superseded'],
  acknowledged: ['superseded'],
  superseded: [],
};

export function canTransitionHandoverStatus(from: HandoverStatus, to: HandoverStatus): boolean {
  return ALLOWED_HANDOVER_TRANSITIONS[from].includes(to);
}

export function groupMedicationEventsByStatus(
  events: readonly MedicationEventRecord[],
): Record<MedicationStatus, MedicationEventRecord[]> {
  const grouped = Object.fromEntries(
    MEDICATION_STATUS_VALUES.map((status) => [status, [] as MedicationEventRecord[]]),
  ) as Record<MedicationStatus, MedicationEventRecord[]>;

  for (const event of events) {
    grouped[event.status].push(event);
  }
  return grouped;
}

export const ATTENTION_MEDICATION_STATUSES: readonly MedicationStatus[] = [
  'refused',
  'missed',
  'not_given',
  'delayed',
  'overdue',
] as const;
