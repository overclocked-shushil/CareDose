import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { decryptVaultFields } from '../auth/identity-vault.crypto';
import { getSupabaseAdminClient } from '../auth/supabase-admin';
import { TwilioSmsService } from './twilio-sms.service';

export const MEDICATION_DUE_SMS_BODY = 'Reminder !! Medicine is due';

function formatIstDate(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function addDaysToIsoDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map((n) => Number.parseInt(n, 10));
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return utc.toISOString().slice(0, 10);
}

export function computeWindowBoundsIso(
  scheduleDate: string,
  startTimeIst: string,
  endTimeIst: string,
): { windowStartIso: string; windowEndIso: string; isOvernight: boolean } {
  const start = startTimeIst.slice(0, 8).padEnd(8, ':00');
  const end = endTimeIst.slice(0, 8).padEnd(8, ':00');
  const isOvernight = end <= start;
  const endDate = isOvernight ? addDaysToIsoDate(scheduleDate, 1) : scheduleDate;
  return {
    windowStartIso: `${scheduleDate}T${start}+05:30`,
    windowEndIso: `${endDate}T${end}+05:30`,
    isOvernight,
  };
}

@Injectable()
export class MedicationReminderService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MedicationReminderService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(private readonly twilio: TwilioSmsService = new TwilioSmsService()) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') {
      return;
    }
    const intervalMs = Math.max(30_000, Number(process.env.REMINDER_POLL_INTERVAL_MS ?? 60_000));
    this.timer = setInterval(() => {
      void this.processDueReminders().catch((err) => {
        this.logger.warn(
          `Medication reminder poll failed: ${err instanceof Error ? err.message : 'unknown error'}`,
        );
      });
    }, intervalMs);
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async processDueReminders(now = new Date()): Promise<{
    checked: number;
    sent: number;
    skipped: number;
    failed: number;
  }> {
    if (this.running) {
      return { checked: 0, sent: 0, skipped: 0, failed: 0 };
    }
    this.running = true;
    let checked = 0;
    let sent = 0;
    let skipped = 0;
    let failed = 0;

    try {
      const supabase = getSupabaseAdminClient();
      const todayIst = formatIstDate(now);
      const yesterdayIst = addDaysToIsoDate(todayIst, -1);

      const { data: schedules, error: schedErr } = await supabase
        .schema('clinical')
        .from('medication_schedules')
        .select(
          'id, organization_id, health_id, window_start_time_ist, window_end_time_ist, scheduled_time_ist, start_date, end_date',
        )
        .eq('is_active', true)
        .lte('start_date', todayIst);

      if (schedErr || !schedules?.length) {
        return { checked: 0, sent: 0, skipped: 0, failed: 0 };
      }

      const typedSchedules = schedules as Array<{
        id: string;
        organization_id: string;
        health_id: string;
        window_start_time_ist: string | null;
        window_end_time_ist: string | null;
        scheduled_time_ist: string;
        start_date: string;
        end_date: string | null;
      }>;

      const candidateOccurrences: Array<{
        scheduleId: string;
        organizationId: string;
        healthId: string;
        scheduleDate: string;
        windowStartIso: string;
        windowEndIso: string;
      }> = [];

      const nowMs = now.getTime();
      for (const s of typedSchedules) {
        const startTime = s.window_start_time_ist ?? s.scheduled_time_ist;
        const endTime = s.window_end_time_ist ?? s.scheduled_time_ist;
        for (const candidateDate of [yesterdayIst, todayIst]) {
          if (candidateDate < s.start_date) continue;
          if (s.end_date && candidateDate > s.end_date) continue;
          const { windowStartIso, windowEndIso, isOvernight } = computeWindowBoundsIso(
            candidateDate,
            startTime,
            endTime,
          );
          if (candidateDate === yesterdayIst && !isOvernight) continue;
          const endMs = Date.parse(windowEndIso);
          if (Number.isFinite(endMs) && nowMs > endMs) {
            candidateOccurrences.push({
              scheduleId: s.id,
              organizationId: s.organization_id,
              healthId: s.health_id,
              scheduleDate: candidateDate,
              windowStartIso,
              windowEndIso,
            });
          }
        }
      }

      checked = candidateOccurrences.length;
      if (checked === 0) {
        return { checked: 0, sent: 0, skipped: 0, failed: 0 };
      }

      const scheduleIds = Array.from(new Set(candidateOccurrences.map((c) => c.scheduleId)));
      const healthIds = Array.from(new Set(candidateOccurrences.map((c) => c.healthId)));

      const [{ data: existingReminders }, { data: marEvents }, { data: patients }] =
        await Promise.all([
          supabase
            .schema('clinical')
            .from('medication_sms_reminders')
            .select('schedule_id, schedule_date, status')
            .in('schedule_id', scheduleIds)
            .in('schedule_date', [yesterdayIst, todayIst]),
          supabase
            .schema('clinical')
            .from('medication_administration_events')
            .select('schedule_id, scheduled_at')
            .in('schedule_id', scheduleIds)
            .gte('scheduled_at', `${yesterdayIst}T00:00:00+05:30`),
          supabase
            .schema('clinical')
            .from('patient_records')
            .select('health_id, org_id, assigned_staff_id, patient_status')
            .in('health_id', healthIds)
            .neq('patient_status', 'discharged'),
        ]);

      const reminderSet = new Set(
        ((existingReminders ?? []) as Array<{ schedule_id: string; schedule_date: string }>).map(
          (r) => `${r.schedule_id}:${r.schedule_date}`,
        ),
      );

      const marBySchedule = new Map<string, number[]>();
      for (const ev of (marEvents ?? []) as Array<{ schedule_id: string | null; scheduled_at: string }>) {
        if (!ev.schedule_id) continue;
        const ms = Date.parse(ev.scheduled_at);
        if (!Number.isFinite(ms)) continue;
        const list = marBySchedule.get(ev.schedule_id) ?? [];
        list.push(ms);
        marBySchedule.set(ev.schedule_id, list);
      }

      const patientMap = new Map<string, { assignedStaffId: string | null }>();
      const staffIds = new Set<string>();
      for (const p of (patients ?? []) as Array<{
        health_id: string;
        org_id: string;
        assigned_staff_id: string | null;
      }>) {
        patientMap.set(`${p.org_id}:${p.health_id}`, { assignedStaffId: p.assigned_staff_id });
        if (p.assigned_staff_id) staffIds.add(p.assigned_staff_id);
      }

      const staffUserMap = new Map<string, { userId: string | null; active: boolean }>();
      const userIds = new Set<string>();
      if (staffIds.size > 0) {
        const { data: staffRows } = await supabase
          .schema('public')
          .from('organization_staff')
          .select('id, user_id, employment_status')
          .in('id', Array.from(staffIds));
        for (const st of (staffRows ?? []) as Array<{
          id: string;
          user_id: string | null;
          employment_status: string;
        }>) {
          staffUserMap.set(st.id, {
            userId: st.user_id,
            active: st.employment_status === 'active',
          });
          if (st.user_id) userIds.add(st.user_id);
        }
      }

      const mobileByUserId = new Map<string, string>();
      if (userIds.size > 0) {
        const { data: vaultRows } = await supabase
          .schema('identity_vault')
          .from('staff_identities')
          .select('user_id, mobile_enc, dek_wrapped')
          .in('user_id', Array.from(userIds));
        for (const v of (vaultRows ?? []) as Array<{
          user_id: string;
          mobile_enc: string | Buffer | null;
          dek_wrapped: string | Buffer;
        }>) {
          if (!v.mobile_enc) continue;
          try {
            const dec = decryptVaultFields({ mobile: v.mobile_enc }, v.dek_wrapped);
            if (dec.mobile?.trim()) {
              mobileByUserId.set(v.user_id, dec.mobile.trim());
            }
          } catch {
            // Skip unreadable vault row safely.
          }
        }
      }

      for (const occ of candidateOccurrences) {
        const key = `${occ.scheduleId}:${occ.scheduleDate}`;
        if (reminderSet.has(key)) continue;

        const startMs = Date.parse(occ.windowStartIso);
        const endMs = Date.parse(occ.windowEndIso);
        const recordedForWindow = (marBySchedule.get(occ.scheduleId) ?? []).some(
          (t) => t >= startMs - 60_000 && t <= endMs + 12 * 3600_000,
        );
        if (recordedForWindow) continue;

        const patient = patientMap.get(`${occ.organizationId}:${occ.healthId}`);
        if (!patient) continue;

        const staff = patient.assignedStaffId ? staffUserMap.get(patient.assignedStaffId) : null;
        const recipientUserId = staff?.active ? staff.userId : null;
        const mobile = recipientUserId ? mobileByUserId.get(recipientUserId) : undefined;

        // Claim unique slot before sending to guarantee at most one SMS even under concurrency
        const { error: claimErr } = await supabase
          .schema('clinical')
          .from('medication_sms_reminders')
          .insert({
            organization_id: occ.organizationId,
            schedule_id: occ.scheduleId,
            health_id: occ.healthId,
            assigned_staff_id: patient.assignedStaffId,
            recipient_user_id: recipientUserId,
            schedule_date: occ.scheduleDate,
            window_start_at: occ.windowStartIso,
            window_end_at: occ.windowEndIso,
            status: 'pending',
          });

        if (claimErr) {
          // Unique constraint collision means another worker already claimed this occurrence.
          continue;
        }
        reminderSet.add(key);

        if (!mobile) {
          await supabase
            .schema('clinical')
            .from('medication_sms_reminders')
            .update({
              status: 'skipped',
              error_message: 'No active assigned nurse mobile number in Identity Vault',
            })
            .eq('schedule_id', occ.scheduleId)
            .eq('schedule_date', occ.scheduleDate);
          skipped += 1;
          continue;
        }

        const smsRes = await this.twilio.sendSms(mobile, MEDICATION_DUE_SMS_BODY);
        const finalStatus = smsRes.sent ? 'sent' : smsRes.skipped ? 'skipped' : 'failed';

        await supabase
          .schema('clinical')
          .from('medication_sms_reminders')
          .update({
            status: finalStatus,
            twilio_message_sid: smsRes.messageSid ?? null,
            error_message: smsRes.error ?? null,
            sent_at: smsRes.sent ? new Date().toISOString() : null,
          })
          .eq('schedule_id', occ.scheduleId)
          .eq('schedule_date', occ.scheduleDate);

        if (finalStatus === 'sent') sent += 1;
        else if (finalStatus === 'skipped') skipped += 1;
        else failed += 1;

        await supabase
          .schema('audit')
          .from('audit_events')
          .insert({
            event_type:
              finalStatus === 'sent'
                ? 'medication_reminder.sms_sent'
                : 'medication_reminder.sms_skipped_or_failed',
            category: 'Administrative Events',
            actor_id: recipientUserId,
            actor_role: 'nurse_caregiver',
            organization_id: occ.organizationId,
            resource_type: 'MedicationSchedule',
            resource_id: occ.scheduleId,
            outcome: finalStatus === 'sent' ? 'Success' : 'Failure',
            metadata: {
              scheduleDate: occ.scheduleDate,
              status: finalStatus,
              ...(smsRes.messageSid ? { messageSid: smsRes.messageSid } : {}),
            },
          })
          .then(() => undefined, () => undefined);
      }

      return { checked, sent, skipped, failed };
    } finally {
      this.running = false;
    }
  }
}
