import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { MedicationStatus } from '@caredose/shared';
import type { AuthContext } from '../auth/auth-context';
import { decryptVaultFields } from '../auth/identity-vault.crypto';
import { getSupabaseAdminClient } from '../auth/supabase-admin';
import { maskHealthId } from '../people/health-id';

const ALLOWED_MAR_STATUSES: readonly MedicationStatus[] = [
  'upcoming',
  'due',
  'overdue',
  'administered',
  'delayed',
  'refused',
  'not_given',
  'missed',
];

function getTodayIstDateString(): string {
  const now = new Date();
  const istMs = now.getTime() + 330 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

function getCurrentIstMinutes(): number {
  const now = new Date();
  const ist = new Date(now.getTime() + 330 * 60 * 1000);
  return ist.getUTCHours() * 60 + ist.getUTCMinutes();
}

function parseTimeIstMinutes(timeStr: string): number {
  const [hh, mm] = timeStr.split(':').map((v) => Number.parseInt(v, 10));
  return (Number.isFinite(hh) ? hh : 0) * 60 + (Number.isFinite(mm) ? mm : 0);
}

function deriveScheduleStatus(
  windowStartTimeIst: string,
  windowEndTimeIst: string | null | undefined,
  latestEventStatus?: string,
): MedicationStatus {
  if (latestEventStatus && ALLOWED_MAR_STATUSES.includes(latestEventStatus as MedicationStatus)) {
    return latestEventStatus as MedicationStatus;
  }
  const nowMin = getCurrentIstMinutes();
  const startMin = parseTimeIstMinutes(windowStartTimeIst);
  const endMinRaw = windowEndTimeIst
    ? parseTimeIstMinutes(windowEndTimeIst)
    : (startMin + 60) % (24 * 60);

  if (endMinRaw > startMin) {
    if (nowMin > endMinRaw) return 'overdue';
    if (nowMin >= startMin) return 'due';
    return 'upcoming';
  }
  // Overnight cross-midnight window (e.g. 23:00 -> 01:00)
  if (nowMin >= startMin || nowMin <= endMinRaw) return 'due';
  return 'upcoming';
}

export interface NurseResidentDto {
  id: string;
  healthId: string;
  maskedHealthId: string;
  name: string;
  roomBed: string;
  roomNumber: string;
  bedNumber: string;
  assignedCaregiver: string;
  assignedStaffId: string | null;
  patientStatus: string;
  residentStatus: 'Active Care' | 'Follow-up Needed' | 'Routine Monitoring';
  doseStatus: MedicationStatus;
}

export interface NurseMarItemDto {
  id: string;
  scheduleId: string;
  healthId: string;
  maskedHealthId: string;
  residentName: string;
  room: string;
  medication: string;
  dose: string;
  prescriber: string;
  scheduledWindow: string;
  scheduledTime: string;
  status: MedicationStatus;
  recordedAt: string | null;
  operationalNotes: string | null;
}

@Injectable()
export class NurseService {
  private requireOrgId(auth: AuthContext): string {
    if (!auth.organizationId) {
      throw new ForbiddenException('Organization context is required');
    }
    return auth.organizationId;
  }

  private async resolveNurseStaffId(orgId: string, userId: string): Promise<string | null> {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .schema('public')
      .from('organization_staff')
      .select('id, employment_status')
      .eq('org_id', orgId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Failed to resolve staff record: ${error.message}`);
    }
    if (!data || data.employment_status !== 'active') {
      return null;
    }
    return data.id as string;
  }

  private async loadAuthorizedResidents(auth: AuthContext): Promise<{
    residents: Array<{
      healthId: string;
      maskedHealthId: string;
      name: string;
      roomNumber: string;
      bedNumber: string;
      roomBed: string;
      patientStatus: string;
      assignedStaffId: string | null;
      assignedCaregiver: string;
      admissionDate: string;
      accessibilityRequirements: string;
    }>;
  }> {
    const orgId = this.requireOrgId(auth);
    const supabase = getSupabaseAdminClient();

    let staffIdFilter: string | null = null;
    if (auth.role === 'nurse_caregiver') {
      staffIdFilter = await this.resolveNurseStaffId(orgId, auth.userId);
      if (!staffIdFilter) {
        return { residents: [] };
      }
    }

    let query = supabase
      .schema('clinical')
      .from('patient_records')
      .select(
        'health_id, org_id, admission_date, patient_status, room_number, bed_number, accessibility_requirements, assigned_staff_id',
      )
      .eq('org_id', orgId)
      .neq('patient_status', 'discharged')
      .order('room_number', { ascending: true })
      .order('bed_number', { ascending: true });

    if (staffIdFilter) {
      query = query.eq('assigned_staff_id', staffIdFilter);
    }

    const { data: records, error: recError } = await query;
    if (recError) {
      throw new InternalServerErrorException(`Failed to fetch residents: ${recError.message}`);
    }

    const rows = (records ?? []) as Array<{
      health_id: string;
      org_id: string;
      admission_date: string;
      patient_status: string;
      room_number: string;
      bed_number: string;
      accessibility_requirements: string;
      assigned_staff_id: string | null;
    }>;

    if (rows.length === 0) {
      return { residents: [] };
    }

    const healthIds = rows.map((r) => r.health_id);
    const staffIds = Array.from(
      new Set(rows.map((r) => r.assigned_staff_id).filter((id): id is string => Boolean(id))),
    );

    const [{ data: identities }, { data: staffRows }] = await Promise.all([
      supabase
        .schema('identity_vault')
        .from('patient_identities')
        .select('health_id, full_legal_name_enc, preferred_name_enc, dek_wrapped')
        .eq('org_id', orgId)
        .in('health_id', healthIds),
      staffIds.length > 0
        ? supabase
            .schema('public')
            .from('organization_staff')
            .select('id, user_id')
            .eq('org_id', orgId)
            .in('id', staffIds)
        : Promise.resolve({ data: [] as Array<{ id: string; user_id: string | null }> }),
    ]);

    const identityByHealthId = new Map<string, string>();
    for (const row of (identities ?? []) as Array<{
      health_id: string;
      full_legal_name_enc: string | Buffer;
      preferred_name_enc: string | Buffer;
      dek_wrapped: string | Buffer;
    }>) {
      try {
        const decrypted = decryptVaultFields(
          {
            preferredName: row.preferred_name_enc,
            fullLegalName: row.full_legal_name_enc,
          },
          row.dek_wrapped,
        );
        identityByHealthId.set(
          row.health_id,
          decrypted.preferredName || decrypted.fullLegalName || maskHealthId(row.health_id),
        );
      } catch {
        identityByHealthId.set(row.health_id, maskHealthId(row.health_id));
      }
    }

    const userIds = Array.from(
      new Set(
        ((staffRows ?? []) as Array<{ id: string; user_id: string | null }>)
          .map((s) => s.user_id)
          .filter((id): id is string => Boolean(id)),
      ),
    );

    const profileByUserId = new Map<string, string>();
    if (userIds.length > 0) {
      const { data: profiles } = await supabase
        .schema('public')
        .from('user_profiles')
        .select('id, display_name')
        .in('id', userIds);
      for (const p of (profiles ?? []) as Array<{ id: string; display_name: string }>) {
        profileByUserId.set(p.id, p.display_name);
      }
    }

    const staffNameById = new Map<string, string>();
    for (const s of (staffRows ?? []) as Array<{ id: string; user_id: string | null }>) {
      if (s.user_id && profileByUserId.has(s.user_id)) {
        staffNameById.set(s.id, profileByUserId.get(s.user_id)!);
      }
    }

    return {
      residents: rows.map((r) => ({
        healthId: r.health_id,
        maskedHealthId: maskHealthId(r.health_id),
        name: identityByHealthId.get(r.health_id) ?? maskHealthId(r.health_id),
        roomNumber: r.room_number,
        bedNumber: r.bed_number,
        roomBed: `Room ${r.room_number} · Bed ${r.bed_number}`,
        patientStatus: r.patient_status,
        assignedStaffId: r.assigned_staff_id,
        assignedCaregiver:
          (r.assigned_staff_id ? staffNameById.get(r.assigned_staff_id) : null) ?? 'Unassigned',
        admissionDate: r.admission_date,
        accessibilityRequirements: r.accessibility_requirements,
      })),
    };
  }

  private async loadMarItemsForResidents(
    orgId: string,
    residents: Array<{
      healthId: string;
      maskedHealthId: string;
      name: string;
      roomBed: string;
    }>,
    dateStr = getTodayIstDateString(),
  ): Promise<NurseMarItemDto[]> {
    if (residents.length === 0) return [];
    const supabase = getSupabaseAdminClient();
    const residentMap = new Map(residents.map((r) => [r.healthId, r]));
    const healthIds = residents.map((r) => r.healthId);

    const dayStartIso = `${dateStr}T00:00:00+05:30`;
    const dayEndIso = `${dateStr}T23:59:59+05:30`;

    const [{ data: schedules, error: schedError }, { data: events, error: eventError }] =
      await Promise.all([
        supabase
          .schema('clinical')
          .from('medication_schedules')
          .select(
            'id, health_id, medication_name, dose_label, prescribing_clinician_ref, scheduled_window, scheduled_time_ist, window_start_time_ist, window_end_time_ist, operational_notes, start_date, end_date',
          )
          .eq('organization_id', orgId)
          .eq('is_active', true)
          .lte('start_date', dateStr)
          .or(`end_date.is.null,end_date.gte.${dateStr}`)
          .in('health_id', healthIds)
          .order('scheduled_time_ist', { ascending: true }),
        supabase
          .schema('clinical')
          .from('medication_administration_events')
          .select('id, schedule_id, health_id, status, recorded_at, operational_notes')
          .eq('organization_id', orgId)
          .in('health_id', healthIds)
          .gte('scheduled_at', dayStartIso)
          .lte('scheduled_at', dayEndIso)
          .order('recorded_at', { ascending: false }),
      ]);

    if (schedError) {
      throw new InternalServerErrorException(`Failed to fetch medication schedules: ${schedError.message}`);
    }
    if (eventError) {
      throw new InternalServerErrorException(`Failed to fetch MAR events: ${eventError.message}`);
    }

    const latestBySchedule = new Map<
      string,
      { status: string; recorded_at: string; operational_notes: string | null }
    >();
    for (const ev of (events ?? []) as Array<{
      schedule_id: string | null;
      status: string;
      recorded_at: string;
      operational_notes: string | null;
    }>) {
      if (ev.schedule_id && !latestBySchedule.has(ev.schedule_id)) {
        latestBySchedule.set(ev.schedule_id, ev);
      }
    }

    return ((schedules ?? []) as Array<{
      id: string;
      health_id: string;
      medication_name: string;
      dose_label: string;
      prescribing_clinician_ref: string;
      scheduled_window: string;
      scheduled_time_ist: string;
      window_start_time_ist: string | null;
      window_end_time_ist: string | null;
      operational_notes: string | null;
    }>).map((s) => {
      const resident = residentMap.get(s.health_id);
      const latest = latestBySchedule.get(s.id);
      const startTime = (s.window_start_time_ist ?? s.scheduled_time_ist).slice(0, 5);
      const endTime = s.window_end_time_ist?.slice(0, 5);
      const timeFormatted = endTime ? `${startTime} – ${endTime} IST` : `${startTime} IST`;
      return {
        id: s.id,
        scheduleId: s.id,
        healthId: s.health_id,
        maskedHealthId: resident?.maskedHealthId ?? maskHealthId(s.health_id),
        residentName: resident?.name ?? maskHealthId(s.health_id),
        room: resident?.roomBed ?? '',
        medication: s.medication_name,
        dose: s.dose_label,
        prescriber: s.prescribing_clinician_ref,
        scheduledWindow: s.scheduled_window,
        scheduledTime: timeFormatted,
        status: deriveScheduleStatus(
          s.window_start_time_ist ?? s.scheduled_time_ist,
          s.window_end_time_ist,
          latest?.status,
        ),
        recordedAt: latest?.recorded_at ?? null,
        operationalNotes: latest?.operational_notes ?? s.operational_notes ?? null,
      };
    });
  }

  async getDashboard(auth: AuthContext) {
    const orgId = this.requireOrgId(auth);
    const { residents } = await this.loadAuthorizedResidents(auth);
    const marItems = await this.loadMarItemsForResidents(orgId, residents);
    const alerts = await this.getAlerts(auth, {});
    const shifts = await this.getShifts(auth);

    const overdueCount = marItems.filter((m) => m.status === 'overdue').length;
    const dueCount = marItems.filter((m) => m.status === 'due').length;
    const upcomingCount = marItems.filter((m) => m.status === 'upcoming').length;
    const recordedCount = marItems.filter(
      (m) =>
        m.status === 'administered' ||
        m.status === 'refused' ||
        m.status === 'not_given' ||
        m.status === 'delayed' ||
        m.status === 'missed',
    ).length;

    return {
      organizationId: orgId,
      organizationName: shifts.organizationName,
      summary: {
        residentsCount: residents.length,
        overdueCount,
        dueCount,
        upcomingCount,
        recordedCount,
        activeAlertsCount: alerts.items.filter((a) => a.status !== 'resolved').length,
      },
      marItems,
      activeShift: shifts.activeShift,
    };
  }

  async getResidents(
    auth: AuthContext,
    filters: { search?: string; status?: string; page?: number; pageSize?: number },
  ) {
    const orgId = this.requireOrgId(auth);
    const { residents } = await this.loadAuthorizedResidents(auth);
    const marItems = await this.loadMarItemsForResidents(orgId, residents);

    const marByHealth = new Map<string, NurseMarItemDto[]>();
    for (const item of marItems) {
      const list = marByHealth.get(item.healthId) ?? [];
      list.push(item);
      marByHealth.set(item.healthId, list);
    }

    const enriched: NurseResidentDto[] = residents.map((r) => {
      const resDoses = marByHealth.get(r.healthId) ?? [];
      const overdueOrRefused = resDoses.find(
        (d) => d.status === 'overdue' || d.status === 'refused' || d.status === 'missed',
      );
      const due = resDoses.find((d) => d.status === 'due');
      const primaryDose = overdueOrRefused ?? due ?? resDoses[0];

      const residentStatus: NurseResidentDto['residentStatus'] = overdueOrRefused
        ? 'Follow-up Needed'
        : due
          ? 'Active Care'
          : 'Routine Monitoring';

      return {
        id: r.healthId,
        healthId: r.healthId,
        maskedHealthId: r.maskedHealthId,
        name: r.name,
        roomBed: r.roomBed,
        roomNumber: r.roomNumber,
        bedNumber: r.bedNumber,
        assignedCaregiver: r.assignedCaregiver,
        assignedStaffId: r.assignedStaffId,
        patientStatus: r.patientStatus,
        residentStatus,
        doseStatus: primaryDose?.status ?? 'upcoming',
      };
    });

    const summary = {
      totalResidents: enriched.length,
      activeCare: enriched.filter((r) => r.residentStatus === 'Active Care').length,
      followUpNeeded: enriched.filter((r) => r.residentStatus === 'Follow-up Needed').length,
      routineMonitoring: enriched.filter((r) => r.residentStatus === 'Routine Monitoring').length,
    };

    const q = filters.search?.trim().toLowerCase() ?? '';
    const filtered = enriched.filter((r) => {
      const matchesStatus = !filters.status || filters.status === 'all' || r.residentStatus === filters.status;
      const matchesQuery =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.maskedHealthId.toLowerCase().includes(q) ||
        r.roomBed.toLowerCase().includes(q) ||
        r.assignedCaregiver.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });

    const page = Math.max(1, filters.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));
    const total = filtered.length;
    const start = (page - 1) * pageSize;

    return {
      summary,
      items: filtered.slice(start, start + pageSize),
      pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    };
  }

  async getResidentDetail(auth: AuthContext, healthId: string) {
    const orgId = this.requireOrgId(auth);
    const { residents } = await this.loadAuthorizedResidents(auth);
    const resident = residents.find((r) => r.healthId === healthId);
    if (!resident) {
      throw new NotFoundException('Resident not found or not assigned to your care scope');
    }

    const supabase = getSupabaseAdminClient();
    const [marItems, { data: vitals }, { data: history }] = await Promise.all([
      this.loadMarItemsForResidents(orgId, [resident]),
      supabase
        .schema('clinical')
        .from('vital_logs')
        .select('id, label, value_text, recorded_at, operational_note')
        .eq('organization_id', orgId)
        .eq('health_id', healthId)
        .order('recorded_at', { ascending: false })
        .limit(10),
      supabase
        .schema('clinical')
        .from('medication_administration_events')
        .select('id, medication_name, dose_label, scheduled_at, status, recorded_at, operational_notes')
        .eq('organization_id', orgId)
        .eq('health_id', healthId)
        .order('recorded_at', { ascending: false })
        .limit(25),
    ]);

    return {
      resident,
      todaySchedule: marItems,
      vitals: vitals ?? [],
      recentAdministrationHistory: history ?? [],
    };
  }

  async getMarSchedule(
    auth: AuthContext,
    filters: { search?: string; status?: string; date?: string; page?: number; pageSize?: number },
  ) {
    const orgId = this.requireOrgId(auth);
    const { residents } = await this.loadAuthorizedResidents(auth);
    const items = await this.loadMarItemsForResidents(
      orgId,
      residents,
      filters.date || getTodayIstDateString(),
    );

    const q = filters.search?.trim().toLowerCase() ?? '';
    const filtered = items.filter((d) => {
      const matchesStatus = !filters.status || filters.status === 'all' || d.status === filters.status;
      const matchesQuery =
        !q ||
        d.residentName.toLowerCase().includes(q) ||
        d.medication.toLowerCase().includes(q) ||
        d.room.toLowerCase().includes(q) ||
        d.maskedHealthId.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });

    const page = Math.max(1, filters.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 50));
    const total = filtered.length;
    const start = (page - 1) * pageSize;

    return {
      items: filtered.slice(start, start + pageSize),
      pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    };
  }

  async recordMarEvent(
    auth: AuthContext,
    scheduleId: string,
    body: { status: MedicationStatus; operationalNotes?: string },
  ) {
    const orgId = this.requireOrgId(auth);
    const RECORDABLE_OUTCOMES: readonly MedicationStatus[] = [
      'administered',
      'refused',
      'delayed',
      'not_given',
    ];
    if (!RECORDABLE_OUTCOMES.includes(body.status)) {
      throw new BadRequestException(
        'Administration outcome must be one of: administered, refused, delayed, not_given',
      );
    }

    const trimmedNotes = body.operationalNotes?.trim() ?? '';
    if (body.status !== 'administered' && !trimmedNotes) {
      throw new BadRequestException(
        'A factual observation or reason is required for Refused, Delayed, or Not Given events',
      );
    }

    const supabase = getSupabaseAdminClient();
    const { data: schedule, error: schedError } = await supabase
      .schema('clinical')
      .from('medication_schedules')
      .select('id, organization_id, health_id, medication_name, dose_label, scheduled_window, scheduled_time_ist')
      .eq('id', scheduleId)
      .eq('organization_id', orgId)
      .maybeSingle();

    if (schedError) {
      throw new InternalServerErrorException(`Failed to load schedule: ${schedError.message}`);
    }
    if (!schedule) {
      throw new NotFoundException('Medication schedule not found in your organization');
    }

    if (auth.role === 'nurse_caregiver') {
      const { residents } = await this.loadAuthorizedResidents(auth);
      if (!residents.some((r) => r.healthId === schedule.health_id)) {
        throw new ForbiddenException('Resident is not assigned to your care scope');
      }
    }

    const dateStr = getTodayIstDateString();
    const dayStartIso = `${dateStr}T00:00:00+05:30`;
    const dayEndIso = `${dateStr}T23:59:59+05:30`;

    const { data: existingToday } = await supabase
      .schema('clinical')
      .from('medication_administration_events')
      .select('id, status')
      .eq('organization_id', orgId)
      .eq('schedule_id', schedule.id)
      .gte('scheduled_at', dayStartIso)
      .lte('scheduled_at', dayEndIso)
      .order('recorded_at', { ascending: false })
      .limit(1);

    const latestToday = existingToday?.[0] as { id: string; status: string } | undefined;
    if (latestToday && latestToday.status === body.status) {
      throw new ConflictException(
        `This schedule has already been recorded as ${body.status} today.`,
      );
    }

    const scheduledAt = `${dateStr}T${schedule.scheduled_time_ist}+05:30`;

    const { data: inserted, error: insertError } = await supabase
      .schema('clinical')
      .from('medication_administration_events')
      .insert({
        organization_id: orgId,
        schedule_id: schedule.id,
        health_id: schedule.health_id,
        medication_name: schedule.medication_name,
        dose_label: schedule.dose_label,
        scheduled_window: schedule.scheduled_window,
        scheduled_at: scheduledAt,
        status: body.status,
        recorded_by: auth.userId,
        operational_notes: trimmedNotes || null,
        event_history: [
          {
            status: body.status,
            recordedAt: new Date().toISOString(),
            recordedBy: auth.userId,
            operationalNotes: trimmedNotes || null,
          },
        ],
      })
      .select('id, schedule_id, health_id, status, recorded_at, recorded_by, operational_notes')
      .single();

    if (insertError) {
      throw new InternalServerErrorException(`Failed to record MAR event: ${insertError.message}`);
    }

    await supabase
      .schema('audit')
      .from('audit_events')
      .insert({
        event_type: 'mar.event_recorded',
        category: 'Administrative Events',
        actor_id: auth.userId,
        actor_role: auth.role,
        organization_id: orgId,
        resource_type: 'MedicationAdministrationEvent',
        resource_id: inserted.id,
        outcome: 'Success',
        metadata: {
          scheduleId: schedule.id,
          healthId: schedule.health_id,
          status: body.status,
        },
      })
      .then(() => undefined, () => undefined);

    return inserted;
  }

  async getShifts(auth: AuthContext) {
    const orgId = this.requireOrgId(auth);
    const supabase = getSupabaseAdminClient();
    const today = getTodayIstDateString();

    const [{ data: shifts, error }, { data: settings }, { data: orgRow }] = await Promise.all([
      supabase
        .schema('clinical')
        .from('staff_shifts')
        .select('id, user_id, shift_name, shift_window, shift_date, time_range, assigned_unit, status')
        .eq('organization_id', orgId)
        .gte('shift_date', today)
        .order('shift_date', { ascending: true })
        .order('time_range', { ascending: true }),
      supabase
        .schema('public')
        .from('organization_settings')
        .select('shift_start_hours_ist')
        .eq('organization_id', orgId)
        .maybeSingle(),
      supabase
        .schema('public')
        .from('organizations')
        .select('name')
        .eq('id', orgId)
        .maybeSingle(),
    ]);

    if (error) {
      throw new InternalServerErrorException(`Failed to fetch shifts: ${error.message}`);
    }

    const rows = (shifts ?? []) as Array<{
      id: string;
      user_id: string | null;
      shift_name: string;
      shift_window: string;
      shift_date: string;
      time_range: string;
      assigned_unit: string;
      status: string;
    }>;

    const userIds = Array.from(new Set(rows.map((r) => r.user_id).filter((id): id is string => Boolean(id))));
    const profileMap = new Map<string, string>();
    if (userIds.length > 0) {
      const { data: profiles } = await supabase
        .schema('public')
        .from('user_profiles')
        .select('id, display_name')
        .in('id', userIds);
      for (const p of (profiles ?? []) as Array<{ id: string; display_name: string }>) {
        profileMap.set(p.id, p.display_name);
      }
    }

    const mapped = rows.map((r) => ({
      id: r.id,
      shiftName: r.shift_name,
      shiftWindow: r.shift_window,
      shiftDate: r.shift_date,
      timeRange: r.time_range,
      assignedUnit: r.assigned_unit,
      status: r.status,
      assignedStaffName: r.user_id ? (profileMap.get(r.user_id) ?? 'Assigned Staff') : 'Unassigned',
      isCurrentUser: r.user_id === auth.userId,
    }));

    const activeShift =
      mapped.find((s) => s.status === 'on_shift' && s.isCurrentUser) ??
      mapped.find((s) => s.status === 'on_shift') ??
      null;

    return {
      organizationName: (orgRow?.name as string | undefined) ?? 'Organization',
      shiftStartHoursIst: (settings?.shift_start_hours_ist as number[] | undefined) ?? [7, 14, 21],
      activeShift,
      shifts: mapped,
    };
  }

  async getAlerts(auth: AuthContext, filters: { category?: string; status?: string }) {
    const orgId = this.requireOrgId(auth);
    const supabase = getSupabaseAdminClient();

    const { data: dbAlerts, error } = await supabase
      .schema('clinical')
      .from('operational_alerts')
      .select(
        'id, health_id, category, severity, title, target_reference, detail, status, created_at, resolved_at, assigned_to, acknowledged_at, acknowledged_by, escalation_status',
      )
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      throw new InternalServerErrorException(`Failed to fetch operational alerts: ${error.message}`);
    }

    const alertRows = (dbAlerts ?? []) as Array<{
      id: string;
      health_id: string | null;
      category: string;
      severity: string;
      title: string;
      target_reference: string;
      detail: string;
      status: string;
      created_at: string;
      resolved_at: string | null;
      assigned_to: string | null;
      acknowledged_at: string | null;
      acknowledged_by: string | null;
      escalation_status: string;
    }>;

    const assigneeIds = Array.from(
      new Set(alertRows.map((a) => a.assigned_to).filter((id): id is string => Boolean(id))),
    );
    const assigneeMap = new Map<string, string>();
    if (assigneeIds.length > 0) {
      const { data: profiles } = await supabase
        .schema('public')
        .from('user_profiles')
        .select('id, display_name')
        .in('id', assigneeIds);
      for (const p of (profiles ?? []) as Array<{ id: string; display_name: string }>) {
        assigneeMap.set(p.id, p.display_name);
      }
    }

    const items = alertRows
      .map((a) => ({
        id: a.id,
        category: a.category,
        severity: a.severity,
        title: a.title,
        maskedHealthId: a.health_id ? maskHealthId(a.health_id) : null,
        targetReference: a.target_reference,
        detail: a.detail,
        status: a.status,
        escalationStatus: a.escalation_status,
        assignedToName: a.assigned_to ? (assigneeMap.get(a.assigned_to) ?? 'Assigned Staff') : 'Unassigned',
        acknowledgedAt: a.acknowledged_at,
        createdAt: a.created_at,
        resolvedAt: a.resolved_at,
      }))
      .filter((a) => (!filters.category || filters.category === 'all' ? true : a.category === filters.category))
      .filter((a) => (!filters.status || filters.status === 'all' ? true : a.status === filters.status));

    return { items };
  }

  async acknowledgeAlert(auth: AuthContext, alertId: string) {
    const orgId = this.requireOrgId(auth);
    const supabase = getSupabaseAdminClient();

    const { data, error } = await supabase
      .schema('clinical')
      .from('operational_alerts')
      .update({
        acknowledged_at: new Date().toISOString(),
        acknowledged_by: auth.userId,
        escalation_status: 'acknowledged',
      })
      .eq('id', alertId)
      .eq('organization_id', orgId)
      .select('id, status, acknowledged_at, escalation_status')
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Failed to acknowledge alert: ${error.message}`);
    }
    if (!data) {
      throw new NotFoundException('Operational alert not found');
    }
    return data;
  }

  async getInventory(auth: AuthContext) {
    const orgId = this.requireOrgId(auth);
    const supabase = getSupabaseAdminClient();

    const [{ data: items, error: itemError }, { data: movements, error: moveError }] =
      await Promise.all([
        supabase
          .schema('clinical')
          .from('inventory_items')
          .select(
            'id, item_name, category, unit, storage_unit, current_stock, reorder_threshold, alert_state, expiry_date, updated_at',
          )
          .eq('organization_id', orgId)
          .order('alert_state', { ascending: false })
          .order('item_name', { ascending: true }),
        supabase
          .schema('clinical')
          .from('inventory_movements')
          .select('id, item_id, delta, movement_type, note, recorded_at')
          .eq('organization_id', orgId)
          .order('recorded_at', { ascending: false })
          .limit(30),
      ]);

    if (itemError) {
      throw new InternalServerErrorException(`Failed to fetch inventory: ${itemError.message}`);
    }
    if (moveError) {
      throw new InternalServerErrorException(`Failed to fetch inventory movements: ${moveError.message}`);
    }

    return {
      items: items ?? [],
      movements: movements ?? [],
    };
  }
}
