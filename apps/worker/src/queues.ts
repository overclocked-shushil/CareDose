import type { ShiftWindow } from '@caredose/shared';

export const HANDOVER_GENERATION_QUEUE = 'handover-generation';

/** Documented Phase 2+ queues — kept as stubs in Phase 1. */
export const PLANNED_STUB_QUEUES = [
  'dose-reminders',
  'dose-overdue-alerts',
  'inventory-restock',
  'report-generation',
] as const;

export interface HandoverJobData {
  organizationId: string;
  shiftDate: string;
  shiftWindow: ShiftWindow;
}

export function buildHandoverJobId(
  organizationId: string,
  shiftDate: string,
  shiftWindow: ShiftWindow,
): string {
  return `handover:${organizationId}:${shiftDate}:${shiftWindow}`;
}

export function buildShiftCron(hourIst: number): string {
  const safeHour = Math.max(0, Math.min(23, Math.floor(hourIst)));
  return `0 ${safeHour} * * *`;
}

export function currentIstDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
