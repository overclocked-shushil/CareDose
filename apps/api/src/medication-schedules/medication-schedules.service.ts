import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { AuthContext } from '../auth/auth-context';
import { decryptVaultFields } from '../auth/identity-vault.crypto';
import { getSupabaseAdminClient } from '../auth/supabase-admin';
import { maskHealthId } from '../people/health-id';
import { getZonedDateAndMinutes } from '../org/shift-status';
import { TwilioSmsService } from '../reminders/twilio-sms.service';

export type ScheduleLifecycleStatus = 'upcoming' | 'active' | 'expired' | 'inactive';

export function computeScheduleLifecycleStatus(
  row: { is_active: boolean; start_date: string; end_date: string | null },
  options: { timezone?: string | null; now?: Date } = {},
): ScheduleLifecycleStatus {
  if (!row.is_active) {
    return 'inactive';
  }
  const tz = options.timezone?.trim() || 'Asia/Kolkata';
  const todayDate = getZonedDateAndMinutes(tz, options.now).dateStr;
  if (row.start_date > todayDate) {
    return 'upcoming';
  }
  if (row.end_date && row.end_date < todayDate) {
    return 'expired';
  }
  return 'active';
}

export const DEMO_NURSE_ALERT_SMS_BODY = 'Alert!! You have to give medicine to patients';
const NURSE_CAREGIVER_ROLES = [
  'registered_nurse',
  'senior_nurse',
  'caregiver',
  'nursing_assistant',
] as const;

const ALLOWED_WINDOWS = ['Morning', 'Afternoon', 'Evening'] as const;
type ScheduleWindow = (typeof ALLOWED_WINDOWS)[number];

export interface CreateMedicationScheduleInput {
  healthId: string;
  medicationName: string;
  doseLabel: string;
  prescribingClinicianRef: string;
  frequencyLabel: string;
  scheduledWindow: ScheduleWindow;
  windowStartTimeIst?: string;
  windowEndTimeIst?: string;
  isOvernight?: boolean;
  scheduledTimeIst?: string;
  startDate: string;
  endDate?: string | null;
  operationalNotes?: string | null;
}

export interface UpdateMedicationScheduleInput {
  medicationName?: string;
  doseLabel?: string;
  prescribingClinicianRef?: string;
  frequencyLabel?: string;
  scheduledWindow?: ScheduleWindow;
  windowStartTimeIst?: string;
  windowEndTimeIst?: string;
  isOvernight?: boolean;
  scheduledTimeIst?: string;
  startDate?: string;
  endDate?: string | null;
  operationalNotes?: string | null;
  correctionReason: string;
}

interface ScheduleRow {
  id: string;
  organization_id: string;
  health_id: string;
  medication_name: string;
  dose_label: string;
  prescribing_clinician_ref: string;
  frequency_label: string;
  scheduled_window: ScheduleWindow;
  scheduled_time_ist: string;
  window_start_time_ist: string | null;
  window_end_time_ist: string | null;
  timezone: string | null;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  operational_notes: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

function addSixtyMinutesTime(timeStr: string): string {
  const [hh, mm, ss] = timeStr.split(':').map((v) => Number.parseInt(v, 10));
  const totalMin = ((hh * 60 + mm + 60) % (24 * 60));
  const nextH = String(Math.floor(totalMin / 60)).padStart(2, '0');
  const nextM = String(totalMin % 60).padStart(2, '0');
  return `${nextH}:${nextM}:${String(ss || 0).padStart(2, '0')}`;
}

function validateTimeWindowPair(start: string, end: string, isOvernight: boolean): void {
  if (start === end) {
    throw new BadRequestException('Window End Time must differ from Window Start Time');
  }
  if (!isOvernight && end < start) {
    throw new BadRequestException(
      'Window End Time must be later than Window Start Time for same-day windows (enable Overnight window if it crosses midnight)',
    );
  }
  if (isOvernight && end > start) {
    throw new BadRequestException(
      'Overnight cross-midnight windows must have a Window End Time earlier in the day than Window Start Time',
    );
  }
}

function normalizeTimeIst(raw: string): string {
  const trimmed = raw.trim();
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(trimmed);
  if (!match) {
    throw new BadRequestException('scheduledTimeIst must be in HH:MM or HH:MM:SS 24-hour format');
  }
  return `${match[1]}:${match[2]}:${match[3] ?? '00'}`;
}

function normalizeDate(raw: string, fieldName: string): string {
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw new BadRequestException(`${fieldName} must be in YYYY-MM-DD format`);
  }
  return trimmed;
}

function requireNonEmpty(value: string | undefined, fieldName: string): string {
  const trimmed = value?.trim() ?? '';
  if (!trimmed) {
    throw new BadRequestException(`${fieldName} is required`);
  }
  return trimmed;
}

@Injectable()
export class MedicationSchedulesService {
  private readonly demoAlertInFlight = new Set<string>();

  constructor(@Optional() private readonly twilio: TwilioSmsService = new TwilioSmsService()) {}

  private requireOrgId(auth: AuthContext): string {
    if (!auth.organizationId) {
      throw new ForbiddenException('Organization context is required');
    }
    return auth.organizationId;
  }

  private async resolveResidentNames(
    orgId: string,
    healthIds: string[],
  ): Promise<Map<string, { name: string; roomBed: string; patientStatus: string }>> {
    const result = new Map<string, { name: string; roomBed: string; patientStatus: string }>();
    if (healthIds.length === 0) return result;

    const supabase = getSupabaseAdminClient();
    const [{ data: patients }, { data: identities }] = await Promise.all([
      supabase
        .schema('clinical')
        .from('patient_records')
        .select('health_id, room_number, bed_number, patient_status')
        .eq('org_id', orgId)
        .in('health_id', healthIds),
      supabase
        .schema('identity_vault')
        .from('patient_identities')
        .select('health_id, full_legal_name_enc, preferred_name_enc, dek_wrapped')
        .eq('org_id', orgId)
        .in('health_id', healthIds),
    ]);

    const nameMap = new Map<string, string>();
    for (const row of (identities ?? []) as Array<{
      health_id: string;
      full_legal_name_enc: string | Buffer;
      preferred_name_enc: string | Buffer;
      dek_wrapped: string | Buffer;
    }>) {
      try {
        const decrypted = decryptVaultFields(
          { preferredName: row.preferred_name_enc, fullLegalName: row.full_legal_name_enc },
          row.dek_wrapped,
        );
        nameMap.set(
          row.health_id,
          decrypted.preferredName || decrypted.fullLegalName || maskHealthId(row.health_id),
        );
      } catch {
        nameMap.set(row.health_id, maskHealthId(row.health_id));
      }
    }

    for (const p of (patients ?? []) as Array<{
      health_id: string;
      room_number: string;
      bed_number: string;
      patient_status: string;
    }>) {
      result.set(p.health_id, {
        name: nameMap.get(p.health_id) ?? maskHealthId(p.health_id),
        roomBed: `Room ${p.room_number} · Bed ${p.bed_number}`,
        patientStatus: p.patient_status,
      });
    }
    return result;
  }

  private async getOrganizationTimezone(orgId: string): Promise<string> {
    const supabase = getSupabaseAdminClient();
    const { data } = await supabase
      .schema('public')
      .from('organizations')
      .select('timezone')
      .eq('id', orgId)
      .maybeSingle();
    return ((data as { timezone?: string } | null)?.timezone ?? 'Asia/Kolkata').trim() || 'Asia/Kolkata';
  }

  private mapScheduleRow(
    row: ScheduleRow,
    residentInfo?: { name: string; roomBed: string; patientStatus: string },
    orgTimezone = 'Asia/Kolkata',
  ) {
    const startTime = (row.window_start_time_ist ?? row.scheduled_time_ist).slice(0, 5);
    const endTime = (
      row.window_end_time_ist ?? addSixtyMinutesTime(row.scheduled_time_ist)
    ).slice(0, 5);
    const effectiveTz = row.timezone || orgTimezone || 'Asia/Kolkata';
    const status = computeScheduleLifecycleStatus(row, { timezone: effectiveTz });
    return {
      id: row.id,
      organizationId: row.organization_id,
      healthId: row.health_id,
      maskedHealthId: maskHealthId(row.health_id),
      residentName: residentInfo?.name ?? maskHealthId(row.health_id),
      roomBed: residentInfo?.roomBed ?? '—',
      patientStatus: residentInfo?.patientStatus ?? 'active',
      medicationName: row.medication_name,
      doseLabel: row.dose_label,
      prescribingClinicianRef: row.prescribing_clinician_ref,
      frequencyLabel: row.frequency_label,
      scheduledWindow: row.scheduled_window,
      scheduledTimeIst: startTime,
      windowStartTimeIst: startTime,
      windowEndTimeIst: endTime,
      isOvernight: endTime <= startTime,
      timezone: effectiveTz,
      startDate: row.start_date,
      endDate: row.end_date,
      isActive: row.is_active,
      status,
      operationalNotes: row.operational_notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  async listSchedules(
    auth: AuthContext,
    filters: {
      healthId?: string;
      status?: string;
      window?: string;
      search?: string;
      page?: number;
      pageSize?: number;
    },
  ) {
    const orgId = this.requireOrgId(auth);
    const supabase = getSupabaseAdminClient();
    const orgTimezone = await this.getOrganizationTimezone(orgId);

    let query = supabase
      .schema('clinical')
      .from('medication_schedules')
      .select(
        'id, organization_id, health_id, medication_name, dose_label, prescribing_clinician_ref, frequency_label, scheduled_window, scheduled_time_ist, window_start_time_ist, window_end_time_ist, timezone, start_date, end_date, is_active, operational_notes, created_by, updated_by, created_at, updated_at',
      )
      .eq('organization_id', orgId)
      .order('scheduled_time_ist', { ascending: true })
      .order('created_at', { ascending: false });

    if (filters.healthId?.trim()) {
      query = query.eq('health_id', filters.healthId.trim());
    }
    if (filters.window && ALLOWED_WINDOWS.includes(filters.window as ScheduleWindow)) {
      query = query.eq('scheduled_window', filters.window);
    }

    const { data, error } = await query;
    if (error) {
      throw new InternalServerErrorException(
        `Failed to fetch medication schedules: ${error.message}`,
      );
    }

    const rows = (data ?? []) as ScheduleRow[];
    const healthIds = Array.from(new Set(rows.map((r) => r.health_id)));
    const residentMap = await this.resolveResidentNames(orgId, healthIds);

    const mapped = rows.map((r) => this.mapScheduleRow(r, residentMap.get(r.health_id), orgTimezone));
    const q = filters.search?.trim().toLowerCase() ?? '';
    const statusFilter = filters.status?.trim().toLowerCase();
    const filtered = mapped.filter((item) => {
      if (
        statusFilter &&
        ['upcoming', 'active', 'expired', 'inactive'].includes(statusFilter) &&
        item.status !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.residentName.toLowerCase().includes(q) ||
        item.healthId.toLowerCase().includes(q) ||
        item.maskedHealthId.toLowerCase().includes(q) ||
        item.medicationName.toLowerCase().includes(q) ||
        item.prescribingClinicianRef.toLowerCase().includes(q)
      );
    });

    const summary = {
      totalSchedules: mapped.length,
      activeSchedules: mapped.filter((m) => m.status === 'active').length,
      upcomingSchedules: mapped.filter((m) => m.status === 'upcoming').length,
      expiredSchedules: mapped.filter((m) => m.status === 'expired').length,
      inactiveSchedules: mapped.filter((m) => m.status === 'inactive').length,
      residentsCovered: new Set(mapped.filter((m) => m.status === 'active').map((m) => m.healthId)).size,
    };

    const page = Math.max(1, filters.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25));
    const total = filtered.length;
    const start = (page - 1) * pageSize;

    return {
      summary,
      items: filtered.slice(start, start + pageSize),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    };
  }

  async getScheduleDetail(auth: AuthContext, scheduleId: string) {
    const orgId = this.requireOrgId(auth);
    const supabase = getSupabaseAdminClient();

    const { data, error } = await supabase
      .schema('clinical')
      .from('medication_schedules')
      .select(
        'id, organization_id, health_id, medication_name, dose_label, prescribing_clinician_ref, frequency_label, scheduled_window, scheduled_time_ist, window_start_time_ist, window_end_time_ist, timezone, start_date, end_date, is_active, operational_notes, created_by, updated_by, created_at, updated_at',
      )
      .eq('id', scheduleId)
      .eq('organization_id', orgId)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(
        `Failed to fetch schedule detail: ${error.message}`,
      );
    }
    if (!data) {
      throw new NotFoundException('Medication schedule not found in your organization');
    }

    const row = data as ScheduleRow;
    const residentMap = await this.resolveResidentNames(orgId, [row.health_id]);

    const [{ data: auditRows }, { count: eventsCount }] = await Promise.all([
      supabase
        .schema('audit')
        .from('audit_events')
        .select('id, event_type, actor_id, actor_role, outcome, metadata, created_at')
        .eq('organization_id', orgId)
        .eq('resource_type', 'MedicationSchedule')
        .eq('resource_id', scheduleId)
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .schema('clinical')
        .from('medication_administration_events')
        .select('id', { count: 'exact', head: true })
        .eq('organization_id', orgId)
        .eq('schedule_id', scheduleId),
    ]);

    return {
      schedule: this.mapScheduleRow(row, residentMap.get(row.health_id)),
      administrationEventsCount: eventsCount ?? 0,
      history: auditRows ?? [],
    };
  }

  async createSchedule(auth: AuthContext, input: CreateMedicationScheduleInput) {
    const orgId = this.requireOrgId(auth);
    const healthId = requireNonEmpty(input.healthId, 'healthId');
    const medicationName = requireNonEmpty(input.medicationName, 'medicationName');
    const doseLabel = requireNonEmpty(input.doseLabel, 'doseLabel');
    const prescribingClinicianRef = requireNonEmpty(
      input.prescribingClinicianRef,
      'prescribingClinicianRef',
    );
    const frequencyLabel = requireNonEmpty(input.frequencyLabel, 'frequencyLabel');

    if (!ALLOWED_WINDOWS.includes(input.scheduledWindow)) {
      throw new BadRequestException('scheduledWindow must be Morning, Afternoon, or Evening');
    }

    const rawStart = input.windowStartTimeIst ?? input.scheduledTimeIst;
    const windowStartTimeIst = normalizeTimeIst(requireNonEmpty(rawStart, 'windowStartTimeIst'));
    const rawEnd = input.windowEndTimeIst?.trim()
      ? input.windowEndTimeIst
      : addSixtyMinutesTime(windowStartTimeIst);
    const windowEndTimeIst = normalizeTimeIst(rawEnd);
    const isOvernight = input.isOvernight ?? windowEndTimeIst < windowStartTimeIst;
    validateTimeWindowPair(windowStartTimeIst, windowEndTimeIst, isOvernight);
    const scheduledTimeIst = windowStartTimeIst;
    const startDate = normalizeDate(requireNonEmpty(input.startDate, 'startDate'), 'startDate');
    const endDate = input.endDate?.trim()
      ? normalizeDate(input.endDate, 'endDate')
      : null;

    if (endDate && endDate < startDate) {
      throw new BadRequestException('endDate cannot be earlier than startDate');
    }

    const supabase = getSupabaseAdminClient();
    const { data: resident, error: resError } = await supabase
      .schema('clinical')
      .from('patient_records')
      .select('health_id, patient_status')
      .eq('org_id', orgId)
      .eq('health_id', healthId)
      .maybeSingle();

    if (resError) {
      throw new InternalServerErrorException(`Failed to verify resident: ${resError.message}`);
    }
    if (!resident) {
      throw new NotFoundException('Resident not found in your organization');
    }
    if (resident.patient_status === 'discharged') {
      throw new BadRequestException('Cannot create medication schedule for a discharged resident');
    }

    const { data: created, error: insertError } = await supabase
      .schema('clinical')
      .from('medication_schedules')
      .insert({
        organization_id: orgId,
        health_id: healthId,
        medication_name: medicationName,
        dose_label: doseLabel,
        prescribing_clinician_ref: prescribingClinicianRef,
        frequency_label: frequencyLabel,
        scheduled_window: input.scheduledWindow,
        scheduled_time_ist: scheduledTimeIst,
        window_start_time_ist: windowStartTimeIst,
        window_end_time_ist: windowEndTimeIst,
        timezone: 'Asia/Kolkata',
        start_date: startDate,
        end_date: endDate,
        is_active: true,
        operational_notes: input.operationalNotes?.trim() || null,
        created_by: auth.userId,
        updated_by: auth.userId,
      })
      .select(
        'id, organization_id, health_id, medication_name, dose_label, prescribing_clinician_ref, frequency_label, scheduled_window, scheduled_time_ist, window_start_time_ist, window_end_time_ist, timezone, start_date, end_date, is_active, operational_notes, created_by, updated_by, created_at, updated_at',
      )
      .single();

    if (insertError || !created) {
      throw new InternalServerErrorException(
        `Failed to create medication schedule: ${insertError?.message ?? 'unknown error'}`,
      );
    }

    const row = created as ScheduleRow;
    await supabase
      .schema('audit')
      .from('audit_events')
      .insert({
        event_type: 'medication_schedule.created',
        category: 'Administrative Events',
        actor_id: auth.userId,
        actor_role: auth.role,
        organization_id: orgId,
        resource_type: 'MedicationSchedule',
        resource_id: row.id,
        outcome: 'Success',
        metadata: {
          healthId: row.health_id,
          medicationName: row.medication_name,
          scheduledWindow: row.scheduled_window,
          scheduledTimeIst: row.scheduled_time_ist,
          startDate: row.start_date,
          endDate: row.end_date,
        },
      })
      .then(() => undefined, () => undefined);

    const residentMap = await this.resolveResidentNames(orgId, [row.health_id]);
    return this.mapScheduleRow(row, residentMap.get(row.health_id));
  }

  async updateSchedule(
    auth: AuthContext,
    scheduleId: string,
    input: UpdateMedicationScheduleInput,
  ) {
    const orgId = this.requireOrgId(auth);
    const correctionReason = requireNonEmpty(input.correctionReason, 'correctionReason');

    const supabase = getSupabaseAdminClient();
    const { data: existing, error: loadError } = await supabase
      .schema('clinical')
      .from('medication_schedules')
      .select(
        'id, organization_id, health_id, medication_name, dose_label, prescribing_clinician_ref, frequency_label, scheduled_window, scheduled_time_ist, window_start_time_ist, window_end_time_ist, timezone, start_date, end_date, is_active, operational_notes, created_by, updated_by, created_at, updated_at',
      )
      .eq('id', scheduleId)
      .eq('organization_id', orgId)
      .maybeSingle();

    if (loadError) {
      throw new InternalServerErrorException(`Failed to load schedule: ${loadError.message}`);
    }
    if (!existing) {
      throw new NotFoundException('Medication schedule not found in your organization');
    }

    const prev = existing as ScheduleRow;
    const nextWindow = input.scheduledWindow ?? prev.scheduled_window;
    if (!ALLOWED_WINDOWS.includes(nextWindow)) {
      throw new BadRequestException('scheduledWindow must be Morning, Afternoon, or Evening');
    }

    const nextStartDate =
      input.startDate !== undefined
        ? normalizeDate(requireNonEmpty(input.startDate, 'startDate'), 'startDate')
        : prev.start_date;
    const nextEndDate =
      input.endDate !== undefined
        ? input.endDate?.trim()
          ? normalizeDate(input.endDate, 'endDate')
          : null
        : prev.end_date;

    if (nextEndDate && nextEndDate < nextStartDate) {
      throw new BadRequestException('endDate cannot be earlier than startDate');
    }

    const prevStart = prev.window_start_time_ist ?? prev.scheduled_time_ist;
    const prevEnd = prev.window_end_time_ist ?? addSixtyMinutesTime(prev.scheduled_time_ist);
    const nextWindowStart =
      input.windowStartTimeIst !== undefined
        ? normalizeTimeIst(requireNonEmpty(input.windowStartTimeIst, 'windowStartTimeIst'))
        : input.scheduledTimeIst !== undefined
          ? normalizeTimeIst(requireNonEmpty(input.scheduledTimeIst, 'scheduledTimeIst'))
          : prevStart;
    const nextWindowEnd =
      input.windowEndTimeIst !== undefined
        ? normalizeTimeIst(requireNonEmpty(input.windowEndTimeIst, 'windowEndTimeIst'))
        : prevEnd;
    const nextIsOvernight = input.isOvernight ?? nextWindowEnd < nextWindowStart;
    validateTimeWindowPair(nextWindowStart, nextWindowEnd, nextIsOvernight);

    const updates = {
      medication_name:
        input.medicationName !== undefined
          ? requireNonEmpty(input.medicationName, 'medicationName')
          : prev.medication_name,
      dose_label:
        input.doseLabel !== undefined
          ? requireNonEmpty(input.doseLabel, 'doseLabel')
          : prev.dose_label,
      prescribing_clinician_ref:
        input.prescribingClinicianRef !== undefined
          ? requireNonEmpty(input.prescribingClinicianRef, 'prescribingClinicianRef')
          : prev.prescribing_clinician_ref,
      frequency_label:
        input.frequencyLabel !== undefined
          ? requireNonEmpty(input.frequencyLabel, 'frequencyLabel')
          : prev.frequency_label,
      scheduled_window: nextWindow,
      scheduled_time_ist: nextWindowStart,
      window_start_time_ist: nextWindowStart,
      window_end_time_ist: nextWindowEnd,
      start_date: nextStartDate,
      end_date: nextEndDate,
      operational_notes:
        input.operationalNotes !== undefined
          ? input.operationalNotes?.trim() || null
          : prev.operational_notes,
      updated_by: auth.userId,
      updated_at: new Date().toISOString(),
    };

    const { data: updated, error: updateError } = await supabase
      .schema('clinical')
      .from('medication_schedules')
      .update(updates)
      .eq('id', scheduleId)
      .eq('organization_id', orgId)
      .select(
        'id, organization_id, health_id, medication_name, dose_label, prescribing_clinician_ref, frequency_label, scheduled_window, scheduled_time_ist, window_start_time_ist, window_end_time_ist, timezone, start_date, end_date, is_active, operational_notes, created_by, updated_by, created_at, updated_at',
      )
      .single();

    if (updateError || !updated) {
      throw new InternalServerErrorException(
        `Failed to update medication schedule: ${updateError?.message ?? 'unknown error'}`,
      );
    }

    const row = updated as ScheduleRow;
    await supabase
      .schema('audit')
      .from('audit_events')
      .insert({
        event_type: 'medication_schedule.corrected',
        category: 'Administrative Events',
        actor_id: auth.userId,
        actor_role: auth.role,
        organization_id: orgId,
        resource_type: 'MedicationSchedule',
        resource_id: row.id,
        outcome: 'Success',
        metadata: {
          healthId: row.health_id,
          correctionReason,
          previous: {
            medicationName: prev.medication_name,
            doseLabel: prev.dose_label,
            prescribingClinicianRef: prev.prescribing_clinician_ref,
            frequencyLabel: prev.frequency_label,
            scheduledWindow: prev.scheduled_window,
            scheduledTimeIst: prev.scheduled_time_ist,
            startDate: prev.start_date,
            endDate: prev.end_date,
          },
          updated: {
            medicationName: row.medication_name,
            doseLabel: row.dose_label,
            prescribingClinicianRef: row.prescribing_clinician_ref,
            frequencyLabel: row.frequency_label,
            scheduledWindow: row.scheduled_window,
            scheduledTimeIst: row.scheduled_time_ist,
            startDate: row.start_date,
            endDate: row.end_date,
          },
        },
      })
      .then(() => undefined, () => undefined);

    const residentMap = await this.resolveResidentNames(orgId, [row.health_id]);
    return this.mapScheduleRow(row, residentMap.get(row.health_id));
  }

  async setScheduleStatus(
    auth: AuthContext,
    scheduleId: string,
    body: { isActive: boolean; reason?: string },
  ) {
    const orgId = this.requireOrgId(auth);
    if (typeof body.isActive !== 'boolean') {
      throw new BadRequestException('isActive boolean is required');
    }

    const supabase = getSupabaseAdminClient();
    const { data: updated, error } = await supabase
      .schema('clinical')
      .from('medication_schedules')
      .update({
        is_active: body.isActive,
        updated_by: auth.userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', scheduleId)
      .eq('organization_id', orgId)
      .select(
        'id, organization_id, health_id, medication_name, dose_label, prescribing_clinician_ref, frequency_label, scheduled_window, scheduled_time_ist, window_start_time_ist, window_end_time_ist, timezone, start_date, end_date, is_active, operational_notes, created_by, updated_by, created_at, updated_at',
      )
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(
        `Failed to update schedule status: ${error.message}`,
      );
    }
    if (!updated) {
      throw new NotFoundException('Medication schedule not found in your organization');
    }

    const row = updated as ScheduleRow;
    await supabase
      .schema('audit')
      .from('audit_events')
      .insert({
        event_type: body.isActive
          ? 'medication_schedule.activated'
          : 'medication_schedule.deactivated',
        category: 'Administrative Events',
        actor_id: auth.userId,
        actor_role: auth.role,
        organization_id: orgId,
        resource_type: 'MedicationSchedule',
        resource_id: row.id,
        outcome: 'Success',
        metadata: {
          healthId: row.health_id,
          isActive: body.isActive,
          reason: body.reason?.trim() || null,
        },
      })
      .then(() => undefined, () => undefined);

    const residentMap = await this.resolveResidentNames(orgId, [row.health_id]);
    return this.mapScheduleRow(row, residentMap.get(row.health_id));
  }

  private normalizeRecipientMobile(raw: string | null | undefined): string | null {
    const cleaned = (raw ?? '').replace(/[\s()-]/g, '').trim();
    if (/^\+\d{10,15}$/.test(cleaned)) {
      return cleaned;
    }
    if (/^[6-9]\d{9}$/.test(cleaned)) {
      return `+91${cleaned}`;
    }
    if (/^91[6-9]\d{9}$/.test(cleaned)) {
      return `+${cleaned}`;
    }
    return null;
  }

  async getDemoAlertRecipientCount(auth: AuthContext): Promise<{
    count: number;
    twilioEnabled: boolean;
  }> {
    const orgId = this.requireOrgId(auth);
    const supabase = getSupabaseAdminClient();
    const { count, error } = await supabase
      .schema('public')
      .from('organization_staff')
      .select('id', { count: 'exact', head: true })
      .eq('org_id', orgId)
      .eq('employment_status', 'active')
      .in('staff_role', [...NURSE_CAREGIVER_ROLES])
      .not('user_id', 'is', null);

    if (error) {
      throw new InternalServerErrorException(`Failed to count active nurses: ${error.message}`);
    }

    return {
      count: count ?? 0,
      twilioEnabled: this.twilio.isConfigured(),
    };
  }

  async sendDemoNurseAlert(auth: AuthContext): Promise<{
    twilioEnabled: boolean;
    totalRecipients: number;
    sent: number;
    failed: number;
    skipped: number;
    message: string;
  }> {
    const orgId = this.requireOrgId(auth);
    if (this.demoAlertInFlight.has(orgId)) {
      throw new ConflictException(
        'A demo SMS alert is already being sent for this organization.',
      );
    }

    this.demoAlertInFlight.add(orgId);
    try {
      const supabase = getSupabaseAdminClient();
      const { data: staffRows, error: staffError } = await supabase
        .schema('public')
        .from('organization_staff')
        .select('id, user_id')
        .eq('org_id', orgId)
        .eq('employment_status', 'active')
        .in('staff_role', [...NURSE_CAREGIVER_ROLES])
        .not('user_id', 'is', null);

      if (staffError) {
        throw new InternalServerErrorException(
          `Failed to load active nurses: ${staffError.message}`,
        );
      }

      const activeStaff = (staffRows ?? []) as Array<{ id: string; user_id: string }>;
      const totalRecipients = activeStaff.length;

      if (process.env.TWILIO_ENABLED === 'false' || !this.twilio.isConfigured()) {
        return {
          twilioEnabled: false,
          totalRecipients,
          sent: 0,
          failed: 0,
          skipped: totalRecipients,
          message: 'Twilio SMS sending is disabled or not configured.',
        };
      }

      if (totalRecipients === 0) {
        return {
          twilioEnabled: true,
          totalRecipients: 0,
          sent: 0,
          failed: 0,
          skipped: 0,
          message: 'No active nurses or caregivers found in this organization.',
        };
      }

      const userIds = activeStaff.map((s) => s.user_id);
      const { data: vaultRows, error: vaultError } = await supabase
        .schema('identity_vault')
        .from('staff_identities')
        .select('user_id, mobile_enc, dek_wrapped')
        .eq('organization_id', orgId)
        .in('user_id', userIds);

      if (vaultError) {
        throw new InternalServerErrorException(
          `Failed to load staff identity records: ${vaultError.message}`,
        );
      }

      const mobileByUserId = new Map<string, string>();
      for (const row of (vaultRows ?? []) as Array<{
        user_id: string;
        mobile_enc: string | Buffer | null;
        dek_wrapped: string | Buffer;
      }>) {
        if (!row.mobile_enc) continue;
        try {
          const dec = decryptVaultFields({ mobile: row.mobile_enc }, row.dek_wrapped);
          const normalized = this.normalizeRecipientMobile(dec.mobile);
          if (normalized) {
            mobileByUserId.set(row.user_id, normalized);
          }
        } catch {
          // Unreadable identity vault entry counts as skipped.
        }
      }

      let sent = 0;
      let failed = 0;
      let skipped = 0;

      for (const staff of activeStaff) {
        const mobile = mobileByUserId.get(staff.user_id);
        if (!mobile) {
          skipped += 1;
          continue;
        }
        const smsRes = await this.twilio.sendSms(mobile, DEMO_NURSE_ALERT_SMS_BODY);
        if (smsRes.sent) {
          sent += 1;
        } else if (smsRes.skipped) {
          skipped += 1;
        } else {
          failed += 1;
        }
      }

      await supabase
        .schema('audit')
        .from('audit_events')
        .insert({
          event_type: 'medication_alert.demo_sms_triggered',
          category: 'Administrative Events',
          actor_id: auth.userId,
          actor_role: auth.role,
          organization_id: orgId,
          resource_type: 'Organization',
          resource_id: orgId,
          outcome: failed > 0 && sent === 0 ? 'Failure' : 'Success',
          metadata: {
            totalRecipients,
            sent,
            failed,
            skipped,
          },
        })
        .then(() => undefined, () => undefined);

      return {
        twilioEnabled: true,
        totalRecipients,
        sent,
        failed,
        skipped,
        message: `Demo SMS alert processed: ${sent} sent, ${failed} failed, ${skipped} skipped.`,
      };
    } finally {
      this.demoAlertInFlight.delete(orgId);
    }
  }
}
