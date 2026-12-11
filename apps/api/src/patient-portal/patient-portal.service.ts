import {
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

function deriveScheduleStatus(scheduledTimeIst: string, latestEventStatus?: string): MedicationStatus {
  if (latestEventStatus) {
    return latestEventStatus as MedicationStatus;
  }
  const nowMin = getCurrentIstMinutes();
  const schedMin = parseTimeIstMinutes(scheduledTimeIst);
  if (nowMin > schedMin + 30) return 'overdue';
  if (nowMin >= schedMin - 30) return 'due';
  return 'upcoming';
}

interface AuthorizedPatientScope {
  organizationId: string;
  healthId: string;
  maskedHealthId: string;
  displayName: string;
  roomBed: string;
  assignedCaregiver: string;
  accessMode: 'self' | 'family_consented';
}

@Injectable()
export class PatientPortalService {
  private async resolveAuthorizedScope(auth: AuthContext): Promise<AuthorizedPatientScope | null> {
    if (!auth.organizationId) {
      throw new ForbiddenException('Organization context is required');
    }
    const orgId = auth.organizationId;
    const supabase = getSupabaseAdminClient();

    // 1. Check direct patient_user_id link first (self-access)
    const { data: selfRecord, error: selfErr } = await supabase
      .schema('clinical')
      .from('patient_records')
      .select('health_id, room_number, bed_number, assigned_staff_id')
      .eq('org_id', orgId)
      .eq('patient_user_id', auth.userId)
      .neq('patient_status', 'discharged')
      .maybeSingle();

    if (selfErr) {
      throw new InternalServerErrorException(`Failed to resolve patient access: ${selfErr.message}`);
    }

    let targetRecord: {
      health_id: string;
      room_number: string;
      bed_number: string;
      assigned_staff_id: string | null;
    } | null = (selfRecord as {
      health_id: string;
      room_number: string;
      bed_number: string;
      assigned_staff_id: string | null;
    } | null) ?? null;
    let accessMode: 'self' | 'family_consented' = 'self';

    // 2. Otherwise check active family consent in identity_vault.family_consents
    if (!targetRecord) {
      const { data: consent, error: consentErr } = await supabase
        .schema('identity_vault')
        .from('family_consents')
        .select('health_id')
        .eq('organization_id', orgId)
        .eq('family_user_id', auth.userId)
        .eq('consent_status', 'active')
        .order('granted_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (consentErr) {
        throw new InternalServerErrorException(`Failed to verify family consent: ${consentErr.message}`);
      }
      if (!consent) {
        return null;
      }

      const { data: consentedRec } = await supabase
        .schema('clinical')
        .from('patient_records')
        .select('health_id, room_number, bed_number, assigned_staff_id')
        .eq('org_id', orgId)
        .eq('health_id', consent.health_id)
        .maybeSingle();

      if (!consentedRec) {
        return null;
      }
      targetRecord = consentedRec as {
        health_id: string;
        room_number: string;
        bed_number: string;
        assigned_staff_id: string | null;
      };
      accessMode = 'family_consented';
    }

    if (!targetRecord) return null;

    // Resolve safe display name + assigned caregiver name (never expose encrypted blobs or full Health ID)
    let displayName = maskHealthId(targetRecord.health_id);
    const { data: identity } = await supabase
      .schema('identity_vault')
      .from('patient_identities')
      .select('preferred_name_enc, full_legal_name_enc, dek_wrapped')
      .eq('org_id', orgId)
      .eq('health_id', targetRecord.health_id)
      .maybeSingle();

    if (identity) {
      try {
        const decrypted = decryptVaultFields(
          {
            preferredName: identity.preferred_name_enc,
            fullLegalName: identity.full_legal_name_enc,
          },
          identity.dek_wrapped,
        );
        displayName = decrypted.preferredName || decrypted.fullLegalName || displayName;
      } catch {
        // Keep masked fallback if decryption fails
      }
    }

    let assignedCaregiver = 'Care Team';
    if (targetRecord.assigned_staff_id) {
      const { data: staff } = await supabase
        .schema('public')
        .from('organization_staff')
        .select('user_id')
        .eq('id', targetRecord.assigned_staff_id)
        .maybeSingle();
      if (staff?.user_id) {
        const { data: profile } = await supabase
          .schema('public')
          .from('user_profiles')
          .select('display_name')
          .eq('id', staff.user_id)
          .maybeSingle();
        if (profile?.display_name) {
          assignedCaregiver = profile.display_name;
        }
      }
    }

    return {
      organizationId: orgId,
      healthId: targetRecord.health_id,
      maskedHealthId: maskHealthId(targetRecord.health_id),
      displayName,
      roomBed: `Room ${targetRecord.room_number} · Bed ${targetRecord.bed_number}`,
      assignedCaregiver,
      accessMode,
    };
  }

  async getDashboard(auth: AuthContext) {
    const scope = await this.resolveAuthorizedScope(auth);
    if (!scope) {
      return {
        authorized: false,
        patient: null,
        medications: [],
        vitals: [],
        updates: [],
        unreadNotificationCount: 0,
      };
    }

    const supabase = getSupabaseAdminClient();
    const today = getTodayIstDateString();
    const dayStartIso = `${today}T00:00:00+05:30`;
    const dayEndIso = `${today}T23:59:59+05:30`;

    const [
      { data: schedules, error: schedErr },
      { data: events, error: evErr },
      { data: vitals, error: vitErr },
      { data: updates, error: updErr },
      { data: notifications, error: notifErr },
      { data: orgRow },
    ] = await Promise.all([
      supabase
        .schema('clinical')
        .from('medication_schedules')
        .select('id, medication_name, dose_label, prescribing_clinician_ref, scheduled_time_ist')
        .eq('organization_id', scope.organizationId)
        .eq('health_id', scope.healthId)
        .eq('is_active', true)
        .order('scheduled_time_ist', { ascending: true }),
      supabase
        .schema('clinical')
        .from('medication_administration_events')
        .select('schedule_id, status, recorded_at')
        .eq('organization_id', scope.organizationId)
        .eq('health_id', scope.healthId)
        .gte('scheduled_at', dayStartIso)
        .lte('scheduled_at', dayEndIso)
        .order('recorded_at', { ascending: false }),
      supabase
        .schema('clinical')
        .from('vital_logs')
        .select('id, label, value_text, recorded_at, operational_note')
        .eq('organization_id', scope.organizationId)
        .eq('health_id', scope.healthId)
        .order('recorded_at', { ascending: false })
        .limit(8),
      supabase
        .schema('clinical')
        .from('care_updates')
        .select('id, category, title, short_description, published_at')
        .eq('organization_id', scope.organizationId)
        .or(`health_id.eq.${scope.healthId},health_id.is.null`)
        .order('published_at', { ascending: false })
        .limit(5),
      supabase
        .schema('clinical')
        .from('notifications')
        .select('id, is_read')
        .eq('organization_id', scope.organizationId)
        .eq('recipient_user_id', auth.userId)
        .eq('is_read', false),
      supabase
        .schema('public')
        .from('organizations')
        .select('name')
        .eq('id', scope.organizationId)
        .maybeSingle(),
    ]);

    if (schedErr || evErr || vitErr || updErr || notifErr) {
      throw new InternalServerErrorException('Failed to load patient dashboard data');
    }

    const latestBySchedule = new Map<string, string>();
    for (const ev of (events ?? []) as Array<{ schedule_id: string | null; status: string }>) {
      if (ev.schedule_id && !latestBySchedule.has(ev.schedule_id)) {
        latestBySchedule.set(ev.schedule_id, ev.status);
      }
    }

    const medications = ((schedules ?? []) as Array<{
      id: string;
      medication_name: string;
      dose_label: string;
      prescribing_clinician_ref: string;
      scheduled_time_ist: string;
    }>).map((s) => ({
      id: s.id,
      name: s.medication_name,
      dose: s.dose_label,
      time: `${s.scheduled_time_ist.slice(0, 5)} IST`,
      prescriber: s.prescribing_clinician_ref,
      status: deriveScheduleStatus(s.scheduled_time_ist, latestBySchedule.get(s.id)),
    }));

    return {
      authorized: true,
      patient: {
        displayName: scope.displayName,
        maskedHealthId: scope.maskedHealthId,
        roomBed: scope.roomBed,
        assignedCaregiver: scope.assignedCaregiver,
        organizationName: (orgRow?.name as string | undefined) ?? 'Organization',
        accessMode: scope.accessMode,
      },
      medications,
      vitals: ((vitals ?? []) as Array<{
        id: string;
        label: string;
        value_text: string;
        recorded_at: string;
        operational_note: string | null;
      }>).map((v) => ({
        id: v.id,
        label: v.label,
        value: v.value_text,
        time: v.recorded_at,
        note: v.operational_note ?? 'Recorded by staff',
      })),
      updates: ((updates ?? []) as Array<{
        id: string;
        category: string;
        title: string;
        short_description: string;
        published_at: string;
      }>).map((u) => ({
        id: u.id,
        title: u.title,
        detail: u.short_description,
        time: u.published_at,
      })),
      unreadNotificationCount: (notifications ?? []).length,
    };
  }

  async getHistory(
    auth: AuthContext,
    filters: { search?: string; status?: string; fromDate?: string; toDate?: string },
  ) {
    const scope = await this.resolveAuthorizedScope(auth);
    if (!scope) {
      return {
        authorized: false,
        summary: { total: 0, administered: 0, delayed: 0, refused: 0, notGiven: 0, missed: 0 },
        items: [],
      };
    }

    const supabase = getSupabaseAdminClient();
    const { data: events, error } = await supabase
      .schema('clinical')
      .from('medication_administration_events')
      .select(
        'id, medication_name, dose_label, scheduled_window, scheduled_at, status, recorded_by, recorded_at, operational_notes',
      )
      .eq('organization_id', scope.organizationId)
      .eq('health_id', scope.healthId)
      .order('recorded_at', { ascending: false })
      .limit(200);

    if (error) {
      throw new InternalServerErrorException(`Failed to fetch medication history: ${error.message}`);
    }

    const rows = (events ?? []) as Array<{
      id: string;
      medication_name: string;
      dose_label: string;
      scheduled_window: string;
      scheduled_at: string;
      status: string;
      recorded_by: string | null;
      recorded_at: string;
      operational_notes: string | null;
    }>;

    const recorderIds = Array.from(
      new Set(rows.map((r) => r.recorded_by).filter((id): id is string => Boolean(id))),
    );
    const recorderMap = new Map<string, string>();
    if (recorderIds.length > 0) {
      const { data: profiles } = await supabase
        .schema('public')
        .from('user_profiles')
        .select('id, display_name')
        .in('id', recorderIds);
      for (const p of (profiles ?? []) as Array<{ id: string; display_name: string }>) {
        recorderMap.set(p.id, p.display_name);
      }
    }

    const allItems = rows.map((r) => {
      const istDate = new Date(new Date(r.recorded_at).getTime() + 330 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      return {
        id: r.id,
        isoDate: istDate,
        dateLabel: istDate,
        scheduledWindow: r.scheduled_window,
        medication: `${r.medication_name} · ${r.dose_label}`,
        dose: r.dose_label,
        recordedStatus: r.status,
        recordedBy: r.recorded_by ? (recorderMap.get(r.recorded_by) ?? 'Care Staff') : 'Care Staff',
        recordedAt: r.recorded_at,
        notes: r.operational_notes ?? undefined,
      };
    });

    const summary = {
      total: allItems.length,
      administered: allItems.filter((i) => i.recordedStatus === 'administered').length,
      delayed: allItems.filter((i) => i.recordedStatus === 'delayed').length,
      refused: allItems.filter((i) => i.recordedStatus === 'refused').length,
      notGiven: allItems.filter((i) => i.recordedStatus === 'not_given').length,
      missed: allItems.filter((i) => i.recordedStatus === 'missed').length,
    };

    const q = filters.search?.trim().toLowerCase() ?? '';
    const items = allItems.filter((item) => {
      const matchesStatus =
        !filters.status || filters.status === 'all' || item.recordedStatus === filters.status;
      const matchesQuery =
        !q ||
        item.medication.toLowerCase().includes(q) ||
        item.recordedBy.toLowerCase().includes(q) ||
        (item.notes?.toLowerCase().includes(q) ?? false);
      const matchesFrom = !filters.fromDate || item.isoDate >= filters.fromDate;
      const matchesTo = !filters.toDate || item.isoDate <= filters.toDate;
      return matchesStatus && matchesQuery && matchesFrom && matchesTo;
    });

    return { authorized: true, summary, items };
  }

  async getUpdates(auth: AuthContext, filters: { search?: string; category?: string; date?: string }) {
    const scope = await this.resolveAuthorizedScope(auth);
    if (!scope) {
      return { authorized: false, items: [], handoverUpdates: [] };
    }

    const supabase = getSupabaseAdminClient();
    const [{ data: updates, error }, { data: settings }] = await Promise.all([
      supabase
        .schema('clinical')
        .from('care_updates')
        .select('id, category, title, short_description, full_description, related_reference, published_at')
        .eq('organization_id', scope.organizationId)
        .or(`health_id.eq.${scope.healthId},health_id.is.null`)
        .order('published_at', { ascending: false })
        .limit(100),
      supabase
        .schema('public')
        .from('organization_settings')
        .select('family_visible_updates')
        .eq('organization_id', scope.organizationId)
        .maybeSingle(),
    ]);

    if (error) {
      throw new InternalServerErrorException(`Failed to fetch care updates: ${error.message}`);
    }

    const handoverUpdates: Array<{
      draftId: string;
      shiftDate: string;
      shiftWindow: string;
      publishedAt: string | null;
      text: string;
    }> = [];

    if (settings?.family_visible_updates) {
      const { data: entries } = await supabase
        .schema('clinical')
        .from('handover_entries')
        .select(
          'draft_id, family_visible_text, handover_drafts!inner(shift_date, shift_window, status, published_to_family, published_at)',
        )
        .eq('organization_id', scope.organizationId)
        .eq('health_id', scope.healthId)
        .not('family_visible_text', 'is', null);

      for (const e of (entries ?? []) as Array<{
        draft_id: string;
        family_visible_text: string | null;
        handover_drafts:
          | {
              shift_date: string;
              shift_window: string;
              status: string;
              published_to_family: boolean;
              published_at: string | null;
            }
          | Array<{
              shift_date: string;
              shift_window: string;
              status: string;
              published_to_family: boolean;
              published_at: string | null;
            }>;
      }>) {
        const draft = Array.isArray(e.handover_drafts) ? e.handover_drafts[0] : e.handover_drafts;
        if (
          draft &&
          draft.published_to_family &&
          (draft.status === 'reviewed' || draft.status === 'acknowledged') &&
          e.family_visible_text
        ) {
          handoverUpdates.push({
            draftId: e.draft_id,
            shiftDate: draft.shift_date,
            shiftWindow: draft.shift_window,
            publishedAt: draft.published_at,
            text: e.family_visible_text,
          });
        }
      }
    }

    const q = filters.search?.trim().toLowerCase() ?? '';
    const items = ((updates ?? []) as Array<{
      id: string;
      category: string;
      title: string;
      short_description: string;
      full_description: string;
      related_reference: string | null;
      published_at: string;
    }>)
      .map((u) => {
        const isoDate = new Date(new Date(u.published_at).getTime() + 330 * 60 * 1000)
          .toISOString()
          .slice(0, 10);
        return {
          id: u.id,
          isoDate,
          dateTimeLabel: u.published_at,
          category: u.category,
          title: u.title,
          shortDescription: u.short_description,
          fullDescription: u.full_description,
          relatedReference: u.related_reference ?? undefined,
        };
      })
      .filter((item) => {
        const matchesCategory =
          !filters.category || filters.category === 'all' || item.category === filters.category;
        const matchesDate = !filters.date || item.isoDate === filters.date;
        const matchesQuery =
          !q ||
          item.title.toLowerCase().includes(q) ||
          item.shortDescription.toLowerCase().includes(q) ||
          item.fullDescription.toLowerCase().includes(q);
        return matchesCategory && matchesDate && matchesQuery;
      });

    return { authorized: true, items, handoverUpdates };
  }

  async getNotifications(auth: AuthContext) {
    if (!auth.organizationId) {
      throw new ForbiddenException('Organization context is required');
    }
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .schema('clinical')
      .from('notifications')
      .select('id, category, severity, title, detail, related_reference, is_read, created_at')
      .eq('organization_id', auth.organizationId)
      .eq('recipient_user_id', auth.userId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      throw new InternalServerErrorException(`Failed to fetch notifications: ${error.message}`);
    }

    const items = ((data ?? []) as Array<{
      id: string;
      category: string;
      severity: 'info' | 'warning' | 'critical';
      title: string;
      detail: string;
      related_reference: string | null;
      is_read: boolean;
      created_at: string;
    }>).map((n) => ({
      id: n.id,
      category: n.category,
      severity: n.severity,
      title: n.title,
      detail: n.detail,
      relatedReference: n.related_reference ?? undefined,
      dateTimeLabel: n.created_at,
      read: n.is_read,
    }));

    return { items };
  }

  async setNotificationRead(auth: AuthContext, id: string, read: boolean) {
    if (!auth.organizationId) {
      throw new ForbiddenException('Organization context is required');
    }
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .schema('clinical')
      .from('notifications')
      .update({
        is_read: read,
        read_at: read ? new Date().toISOString() : null,
      })
      .eq('id', id)
      .eq('organization_id', auth.organizationId)
      .eq('recipient_user_id', auth.userId)
      .select('id, is_read')
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Failed to update notification: ${error.message}`);
    }
    if (!data) {
      throw new NotFoundException('Notification not found');
    }
    return data;
  }

  async markAllNotificationsRead(auth: AuthContext) {
    if (!auth.organizationId) {
      throw new ForbiddenException('Organization context is required');
    }
    const supabase = getSupabaseAdminClient();
    const { error } = await supabase
      .schema('clinical')
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('organization_id', auth.organizationId)
      .eq('recipient_user_id', auth.userId)
      .eq('is_read', false);

    if (error) {
      throw new InternalServerErrorException(`Failed to mark notifications read: ${error.message}`);
    }
    return { updated: true };
  }
}
