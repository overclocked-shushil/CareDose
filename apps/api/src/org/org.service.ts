import {
  BadRequestException,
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
import {
  computeShiftStatus,
  getZonedDateAndMinutes,
  parseTimeMinutes,
} from './shift-status';

export { computeShiftStatus };

const TERMINAL_EVENT_STATUSES = new Set<MedicationStatus>([
  'administered',
  'delayed',
  'refused',
  'not_given',
  'missed',
]);

const ALLOWED_MOVEMENT_TYPES = ['restock', 'dispensed', 'adjustment', 'expired'] as const;
type MovementType = (typeof ALLOWED_MOVEMENT_TYPES)[number];

const ALLOWED_SHIFT_WINDOWS = ['morning_afternoon', 'afternoon_night', 'night_morning'] as const;
type ShiftWindow = (typeof ALLOWED_SHIFT_WINDOWS)[number];

function deriveScheduleStatusInTz(
  windowStartTime: string,
  windowEndTime: string | null | undefined,
  nowMin: number,
  latestEventStatus?: string,
): MedicationStatus {
  if (latestEventStatus) {
    return latestEventStatus as MedicationStatus;
  }
  const startMin = parseTimeMinutes(windowStartTime);
  const endMin = windowEndTime ? parseTimeMinutes(windowEndTime) : (startMin + 60) % (24 * 60);

  if (endMin > startMin) {
    if (nowMin > endMin) return 'overdue';
    if (nowMin >= startMin) return 'due';
    return 'upcoming';
  }
  // Overnight window (e.g. 23:00 -> 01:00)
  if (nowMin >= startMin || nowMin <= endMin) return 'due';
  return 'upcoming';
}

export function computeInventoryAlertState(
  currentStock: number,
  reorderThreshold: number,
): 'OK' | 'Low' | 'Reorder' {
  if (currentStock <= reorderThreshold) return 'Reorder';
  if (currentStock <= reorderThreshold + 10) return 'Low';
  return 'OK';
}

@Injectable()
export class OrgService {
  private requireOrgId(auth: AuthContext): string {
    if (!auth.organizationId) {
      throw new ForbiddenException('Organization context is required');
    }
    return auth.organizationId;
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

  async getDashboard(auth: AuthContext) {
    const orgId = this.requireOrgId(auth);
    const supabase = getSupabaseAdminClient();
    const timezone = await this.getOrganizationTimezone(orgId);
    const { dateStr: today, yesterdayStr, minutes: nowMin } = getZonedDateAndMinutes(timezone);
    const thirtyDaysAgoIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    const [
      { data: patientRows, error: patientErr },
      { data: scheduleRows, error: schedErr },
      { data: eventRows, error: eventErr },
      { data: inventoryRows, error: invErr },
      { data: shiftRows, error: shiftErr },
    ] = await Promise.all([
      supabase
        .schema('clinical')
        .from('patient_records')
        .select('health_id, room_number, bed_number, patient_status')
        .eq('org_id', orgId)
        .neq('patient_status', 'discharged')
        .order('room_number', { ascending: true })
        .order('bed_number', { ascending: true }),
      supabase
        .schema('clinical')
        .from('medication_schedules')
        .select('id, health_id, window_start_time_ist, window_end_time_ist, scheduled_time_ist, start_date, end_date, is_active')
        .eq('organization_id', orgId)
        .eq('is_active', true)
        .lte('start_date', today),
      supabase
        .schema('clinical')
        .from('medication_administration_events')
        .select('id, schedule_id, health_id, status, scheduled_at, recorded_at')
        .eq('organization_id', orgId)
        .gte('recorded_at', thirtyDaysAgoIso)
        .order('recorded_at', { ascending: false }),
      supabase
        .schema('clinical')
        .from('inventory_items')
        .select('id, item_name, unit, current_stock, reorder_threshold, alert_state')
        .eq('organization_id', orgId)
        .order('alert_state', { ascending: false })
        .order('item_name', { ascending: true }),
      supabase
        .schema('clinical')
        .from('staff_shifts')
        .select('id, user_id, shift_name, shift_window, shift_date, time_range, assigned_unit, status')
        .eq('organization_id', orgId)
        .gte('shift_date', yesterdayStr)
        .order('shift_date', { ascending: true })
        .order('time_range', { ascending: true })
        .limit(20),
    ]);

    if (patientErr) throw new InternalServerErrorException(`Failed to load residents: ${patientErr.message}`);
    if (schedErr) throw new InternalServerErrorException(`Failed to load schedules: ${schedErr.message}`);
    if (eventErr) throw new InternalServerErrorException(`Failed to load MAR events: ${eventErr.message}`);
    if (invErr) throw new InternalServerErrorException(`Failed to load inventory: ${invErr.message}`);
    if (shiftErr) throw new InternalServerErrorException(`Failed to load shifts: ${shiftErr.message}`);

    const patients = (patientRows ?? []) as Array<{
      health_id: string;
      room_number: string;
      bed_number: string;
      patient_status: string;
    }>;

    const activeSchedules = ((scheduleRows ?? []) as Array<{
      id: string;
      health_id: string;
      window_start_time_ist: string | null;
      window_end_time_ist: string | null;
      scheduled_time_ist: string;
      start_date: string;
      end_date: string | null;
    }>).filter((s) => !s.end_date || s.end_date >= today);

    const events = (eventRows ?? []) as Array<{
      id: string;
      schedule_id: string;
      health_id: string;
      status: string;
      scheduled_at: string;
      recorded_at: string;
    }>;

    // Deduplicate 30-day events by (schedule_id, localDate) taking latest recorded_at
    const dedup30 = new Map<string, { status: string }>();
    const todayLatestBySchedule = new Map<string, { status: string; recorded_at: string }>();
    const latestCheckByHealth = new Map<string, string>();

    for (const ev of events) {
      const evDate = getZonedDateAndMinutes(timezone, new Date(ev.recorded_at)).dateStr;
      const key = `${ev.schedule_id}::${evDate}`;
      if (!dedup30.has(key)) {
        dedup30.set(key, { status: ev.status });
      }
      if (evDate === today && !todayLatestBySchedule.has(ev.schedule_id)) {
        todayLatestBySchedule.set(ev.schedule_id, { status: ev.status, recorded_at: ev.recorded_at });
      }
      if (!latestCheckByHealth.has(ev.health_id)) {
        latestCheckByHealth.set(ev.health_id, ev.recorded_at);
      }
    }

    let overdueDoses = 0;
    let administeredToday = 0;
    const activeMedsByHealth = new Map<string, number>();
    const residentStatusesByHealth = new Map<string, MedicationStatus[]>();

    for (const sched of activeSchedules) {
      activeMedsByHealth.set(sched.health_id, (activeMedsByHealth.get(sched.health_id) ?? 0) + 1);
      const todayEv = todayLatestBySchedule.get(sched.id);
      const derived = deriveScheduleStatusInTz(
        sched.window_start_time_ist ?? sched.scheduled_time_ist,
        sched.window_end_time_ist,
        nowMin,
        todayEv?.status,
      );
      if (derived === 'overdue') overdueDoses += 1;
      if (derived === 'administered') administeredToday += 1;
      const list = residentStatusesByHealth.get(sched.health_id) ?? [];
      list.push(derived);
      residentStatusesByHealth.set(sched.health_id, list);
    }

    // Also count administered events today for schedules not in activeSchedules (e.g. one-time completed)
    for (const [schedId, ev] of todayLatestBySchedule.entries()) {
      if (ev.status === 'administered' && !activeSchedules.some((s) => s.id === schedId)) {
        administeredToday += 1;
      }
    }

    // 30-day adherence rate (administered / recorded terminal events)
    let recorded30 = 0;
    let administered30 = 0;
    for (const ev of dedup30.values()) {
      if (TERMINAL_EVENT_STATUSES.has(ev.status as MedicationStatus)) {
        recorded30 += 1;
        if (ev.status === 'administered') administered30 += 1;
      }
    }
    const adherenceRate = recorded30 > 0 ? Math.round((administered30 / recorded30) * 100) : null;

    const inventoryList = (inventoryRows ?? []) as Array<{
      id: string;
      item_name: string;
      unit: string;
      current_stock: number;
      reorder_threshold: number;
      alert_state: 'OK' | 'Low' | 'Reorder';
    }>;
    const lowStockAlerts = inventoryList.filter((i) => i.alert_state !== 'OK').length;

    // Decrypt resident names from Identity Vault
    const healthIds = patients.map((p) => p.health_id);
    const nameMap = new Map<string, string>();
    if (healthIds.length > 0) {
      const { data: identities } = await supabase
        .schema('identity_vault')
        .from('patient_identities')
        .select('health_id, full_legal_name_enc, preferred_name_enc, dek_wrapped')
        .eq('org_id', orgId)
        .in('health_id', healthIds);

      for (const idRow of (identities ?? []) as Array<{
        health_id: string;
        full_legal_name_enc: string;
        preferred_name_enc: string | null;
        dek_wrapped: string;
      }>) {
        try {
          const dec = decryptVaultFields(
            {
              fullLegalName: idRow.full_legal_name_enc,
              preferredName: idRow.preferred_name_enc,
            },
            idRow.dek_wrapped,
          );
          nameMap.set(idRow.health_id, dec.preferredName || dec.fullLegalName || maskHealthId(idRow.health_id));
        } catch {
          nameMap.set(idRow.health_id, maskHealthId(idRow.health_id));
        }
      }
    }

    const residents = patients.map((p) => {
      const statuses = residentStatusesByHealth.get(p.health_id) ?? [];
      let status: MedicationStatus = 'upcoming';
      if (statuses.includes('overdue')) status = 'overdue';
      else if (statuses.includes('due')) status = 'due';
      else if (statuses.includes('delayed')) status = 'delayed';
      else if (statuses.includes('refused')) status = 'refused';
      else if (statuses.includes('not_given')) status = 'not_given';
      else if (statuses.includes('upcoming')) status = 'upcoming';
      else if (statuses.includes('administered')) status = 'administered';

      const lastRecorded = latestCheckByHealth.get(p.health_id) ?? null;
      return {
        id: p.health_id,
        maskedHealthId: maskHealthId(p.health_id),
        name: nameMap.get(p.health_id) ?? maskHealthId(p.health_id),
        room: `Room ${p.room_number} · Bed ${p.bed_number}`,
        activeMeds: activeMedsByHealth.get(p.health_id) ?? 0,
        lastCheck: lastRecorded,
        status,
      };
    });

    // Staff & Shifts summary
    const shifts = (shiftRows ?? []) as Array<{
      id: string;
      user_id: string | null;
      shift_name: string;
      shift_window: string;
      shift_date: string;
      time_range: string;
      assigned_unit: string;
      status: string;
    }>;
    const shiftUserIds = Array.from(new Set(shifts.map((s) => s.user_id).filter((x): x is string => Boolean(x))));
    const shiftProfileMap = new Map<string, string>();
    if (shiftUserIds.length > 0) {
      const { data: profiles } = await supabase
        .schema('public')
        .from('user_profiles')
        .select('id, display_name')
        .in('id', shiftUserIds);
      for (const pr of (profiles ?? []) as Array<{ id: string; display_name: string }>) {
        shiftProfileMap.set(pr.id, pr.display_name);
      }
    }

    const staffShifts = shifts
      .map((s) => {
        const computed = computeShiftStatus(
          s.shift_date,
          s.time_range,
          Boolean(s.user_id),
          s.status,
          today,
          yesterdayStr,
          nowMin,
        );
        return {
          id: s.id,
          role: s.user_id ? (shiftProfileMap.get(s.user_id) ?? 'Assigned Staff') : 'Unassigned Slot',
          assignedUnit: s.assigned_unit,
          shift: `${s.shift_name} (${s.time_range})`,
          status:
            computed === 'on_shift'
              ? 'Active'
              : computed === 'unassigned'
                ? 'Unassigned'
                : computed === 'completed'
                  ? 'Completed'
                  : 'Upcoming',
        };
      })
      .filter((s) => s.status !== 'Completed')
      .slice(0, 5);

    const inventory = inventoryList.slice(0, 5).map((i) => ({
      id: i.id,
      item: i.item_name,
      stockLevel: `${i.current_stock} ${i.unit}`,
      alertState: i.alert_state,
    }));

    return {
      timezone,
      kpis: {
        totalResidents: patients.length,
        activeMedications: activeSchedules.length,
        overdueDoses,
        administeredToday,
        lowStockAlerts,
        adherenceRate,
      },
      residents,
      staffShifts,
      inventory,
    };
  }

  async getInventory(auth: AuthContext) {
    const orgId = this.requireOrgId(auth);
    const supabase = getSupabaseAdminClient();

    const [{ data: items, error: itemError }, { data: movements, error: moveError }] = await Promise.all([
      supabase
        .schema('clinical')
        .from('inventory_items')
        .select(
          'id, item_name, category, unit, storage_unit, current_stock, reorder_threshold, alert_state, updated_at',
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
        .limit(50),
    ]);

    if (itemError) throw new InternalServerErrorException(`Failed to fetch inventory: ${itemError.message}`);
    if (moveError) throw new InternalServerErrorException(`Failed to fetch inventory movements: ${moveError.message}`);

    const rows = (items ?? []) as Array<{
      id: string;
      item_name: string;
      category: string;
      unit: string;
      storage_unit: string;
      current_stock: number;
      reorder_threshold: number;
      alert_state: 'OK' | 'Low' | 'Reorder';
      updated_at: string;
    }>;

    return {
      items: rows.map((r) => ({
        id: r.id,
        itemName: r.item_name,
        category: r.category,
        unit: r.unit,
        storageUnit: r.storage_unit,
        currentStock: r.current_stock,
        reorderThreshold: r.reorder_threshold,
        alertState: r.alert_state,
        lastUpdated: r.updated_at,
      })),
      summary: {
        total: rows.length,
        ok: rows.filter((r) => r.alert_state === 'OK').length,
        low: rows.filter((r) => r.alert_state === 'Low').length,
        reorder: rows.filter((r) => r.alert_state === 'Reorder').length,
      },
      movements: movements ?? [],
    };
  }

  async createInventoryItem(
    auth: AuthContext,
    body: {
      itemName: string;
      category: string;
      unit: string;
      storageUnit: string;
      currentStock: number;
      reorderThreshold: number;
    },
  ) {
    const orgId = this.requireOrgId(auth);
    const itemName = body.itemName?.trim();
    const category = body.category?.trim();
    const unit = body.unit?.trim();
    const storageUnit = body.storageUnit?.trim();
    const currentStock = Number(body.currentStock);
    const reorderThreshold = Number(body.reorderThreshold);

    if (!itemName || !category || !unit || !storageUnit) {
      throw new BadRequestException('Item name, category, unit, and storage unit are required.');
    }
    if (!Number.isInteger(currentStock) || currentStock < 0) {
      throw new BadRequestException('Current stock must be a non-negative integer.');
    }
    if (!Number.isInteger(reorderThreshold) || reorderThreshold < 0) {
      throw new BadRequestException('Reorder threshold must be a non-negative integer.');
    }

    const alertState = computeInventoryAlertState(currentStock, reorderThreshold);
    const supabase = getSupabaseAdminClient();
    const nowIso = new Date().toISOString();

    const { data: created, error } = await supabase
      .schema('clinical')
      .from('inventory_items')
      .insert({
        organization_id: orgId,
        item_name: itemName,
        category,
        unit,
        storage_unit: storageUnit,
        current_stock: currentStock,
        reorder_threshold: reorderThreshold,
        alert_state: alertState,
        last_updated_by: auth.userId,
        updated_at: nowIso,
      })
      .select(
        'id, item_name, category, unit, storage_unit, current_stock, reorder_threshold, alert_state, updated_at',
      )
      .single();

    if (error || !created) {
      throw new InternalServerErrorException(`Failed to create inventory item: ${error?.message ?? 'unknown'}`);
    }

    if (currentStock > 0) {
      await supabase
        .schema('clinical')
        .from('inventory_movements')
        .insert({
          organization_id: orgId,
          item_id: created.id,
          delta: currentStock,
          movement_type: 'restock',
          note: 'Initial stock entry',
          recorded_by: auth.userId,
          recorded_at: nowIso,
        });
    }

    await supabase
      .schema('audit')
      .from('audit_events')
      .insert({
        event_type: 'inventory.item_created',
        category: 'Administrative Events',
        actor_id: auth.userId,
        actor_role: auth.role,
        organization_id: orgId,
        resource_type: 'InventoryItem',
        resource_id: created.id,
        outcome: 'Success',
        metadata: { currentStock, reorderThreshold, alertState },
      })
      .then(() => undefined, () => undefined);

    return created;
  }

  async adjustInventoryStock(
    auth: AuthContext,
    itemId: string,
    body: {
      newStock?: number;
      delta?: number;
      movementType?: MovementType;
      note?: string;
    },
  ) {
    const orgId = this.requireOrgId(auth);
    const supabase = getSupabaseAdminClient();

    const { data: existing, error: fetchErr } = await supabase
      .schema('clinical')
      .from('inventory_items')
      .select('id, current_stock, reorder_threshold, item_name, unit')
      .eq('id', itemId)
      .eq('organization_id', orgId)
      .maybeSingle();

    if (fetchErr) {
      throw new InternalServerErrorException(`Failed to load inventory item: ${fetchErr.message}`);
    }
    if (!existing) {
      throw new NotFoundException('Inventory item not found');
    }

    const row = existing as {
      id: string;
      current_stock: number;
      reorder_threshold: number;
      item_name: string;
      unit: string;
    };

    let nextStock: number;
    if (typeof body.newStock === 'number') {
      nextStock = body.newStock;
    } else if (typeof body.delta === 'number') {
      nextStock = row.current_stock + body.delta;
    } else {
      throw new BadRequestException('Either newStock or delta must be provided.');
    }

    if (!Number.isInteger(nextStock) || nextStock < 0) {
      throw new BadRequestException('Resulting stock quantity must be a non-negative integer.');
    }

    const delta = nextStock - row.current_stock;
    if (delta === 0) {
      throw new BadRequestException('New stock quantity must differ from current stock.');
    }

    const movementType: MovementType =
      body.movementType && ALLOWED_MOVEMENT_TYPES.includes(body.movementType)
        ? body.movementType
        : delta > 0
          ? 'restock'
          : 'adjustment';

    const nowIso = new Date().toISOString();
    const nextAlertState = computeInventoryAlertState(nextStock, row.reorder_threshold);

    // Record immutable movement first
    const { error: moveErr } = await supabase
      .schema('clinical')
      .from('inventory_movements')
      .insert({
        organization_id: orgId,
        item_id: row.id,
        delta,
        movement_type: movementType,
        note: body.note?.trim() || null,
        recorded_by: auth.userId,
        recorded_at: nowIso,
      });

    if (moveErr) {
      throw new InternalServerErrorException(`Failed to record inventory movement: ${moveErr.message}`);
    }

    const { data: updated, error: updateErr } = await supabase
      .schema('clinical')
      .from('inventory_items')
      .update({
        current_stock: nextStock,
        alert_state: nextAlertState,
        last_updated_by: auth.userId,
        updated_at: nowIso,
      })
      .eq('id', row.id)
      .eq('organization_id', orgId)
      .select(
        'id, item_name, category, unit, storage_unit, current_stock, reorder_threshold, alert_state, updated_at',
      )
      .single();

    if (updateErr || !updated) {
      throw new InternalServerErrorException(`Failed to update inventory item: ${updateErr?.message ?? 'unknown'}`);
    }

    await supabase
      .schema('audit')
      .from('audit_events')
      .insert({
        event_type: 'inventory.stock_adjusted',
        category: 'Administrative Events',
        actor_id: auth.userId,
        actor_role: auth.role,
        organization_id: orgId,
        resource_type: 'InventoryItem',
        resource_id: row.id,
        outcome: 'Success',
        metadata: {
          previousStock: row.current_stock,
          newStock: nextStock,
          delta,
          movementType,
          alertState: nextAlertState,
        },
      })
      .then(() => undefined, () => undefined);

    return {
      id: updated.id,
      itemName: updated.item_name,
      category: updated.category,
      unit: updated.unit,
      storageUnit: updated.storage_unit,
      currentStock: updated.current_stock,
      reorderThreshold: updated.reorder_threshold,
      alertState: updated.alert_state,
      lastUpdated: updated.updated_at,
    };
  }

  async getAlerts(auth: AuthContext, filters: { category?: string; status?: string }) {
    const orgId = this.requireOrgId(auth);
    const supabase = getSupabaseAdminClient();

    const { data: dbAlerts, error } = await supabase
      .schema('clinical')
      .from('operational_alerts')
      .select(
        'id, health_id, category, severity, title, target_reference, detail, status, created_at, resolved_at, assigned_to, acknowledged_at, escalation_status',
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
      severity: 'primary' | 'warning' | 'error';
      title: string;
      target_reference: string;
      detail: string;
      status: 'open' | 'follow_up_required' | 'resolved';
      created_at: string;
      resolved_at: string | null;
      assigned_to: string | null;
      acknowledged_at: string | null;
      escalation_status: string;
    }>;

    const openRows = alertRows.filter((a) => a.status !== 'resolved');
    const summary = {
      totalOpen: openRows.length,
      inventoryAlerts: openRows.filter(
        (a) => a.category === 'Low Stock' || a.category === 'Reorder Needed',
      ).length,
      shiftCoverageAlerts: openRows.filter((a) => a.category === 'Unassigned Shift').length,
      roundFollowUpAlerts: openRows.filter((a) => a.category === 'Overdue Round').length,
    };

    const items = alertRows
      .filter((a) => (!filters.category || filters.category === 'all' ? true : a.category === filters.category))
      .filter((a) => (!filters.status || filters.status === 'all' ? true : a.status === filters.status))
      .map((a) => ({
        id: a.id,
        title: a.title,
        category: a.category,
        targetReference: a.target_reference,
        detail: a.detail,
        severity: a.severity,
        status: a.status,
        escalationStatus: a.escalation_status,
        acknowledgedAt: a.acknowledged_at,
        createdAt: a.created_at,
        resolvedAt: a.resolved_at,
      }));

    return { items, summary };
  }

  async acknowledgeAlert(auth: AuthContext, alertId: string) {
    const orgId = this.requireOrgId(auth);
    const supabase = getSupabaseAdminClient();
    const nowIso = new Date().toISOString();

    const { data, error } = await supabase
      .schema('clinical')
      .from('operational_alerts')
      .update({
        acknowledged_at: nowIso,
        acknowledged_by: auth.userId,
        escalation_status: 'acknowledged',
      })
      .eq('id', alertId)
      .eq('organization_id', orgId)
      .select('id, status, acknowledged_at, escalation_status')
      .maybeSingle();

    if (error) throw new InternalServerErrorException(`Failed to acknowledge alert: ${error.message}`);
    if (!data) throw new NotFoundException('Operational alert not found');
    return data;
  }

  async resolveAlert(auth: AuthContext, alertId: string) {
    const orgId = this.requireOrgId(auth);
    const supabase = getSupabaseAdminClient();
    const nowIso = new Date().toISOString();

    const { data, error } = await supabase
      .schema('clinical')
      .from('operational_alerts')
      .update({
        status: 'resolved',
        resolved_at: nowIso,
        resolved_by: auth.userId,
        escalation_status: 'resolved',
      })
      .eq('id', alertId)
      .eq('organization_id', orgId)
      .select('id, status, resolved_at, escalation_status')
      .maybeSingle();

    if (error) throw new InternalServerErrorException(`Failed to resolve alert: ${error.message}`);
    if (!data) throw new NotFoundException('Operational alert not found');

    await supabase
      .schema('audit')
      .from('audit_events')
      .insert({
        event_type: 'alert.resolved',
        category: 'Administrative Events',
        actor_id: auth.userId,
        actor_role: auth.role,
        organization_id: orgId,
        resource_type: 'OperationalAlert',
        resource_id: alertId,
        outcome: 'Success',
      })
      .then(() => undefined, () => undefined);

    return data;
  }

  async getShifts(auth: AuthContext) {
    const orgId = this.requireOrgId(auth);
    const supabase = getSupabaseAdminClient();
    const timezone = await this.getOrganizationTimezone(orgId);
    const { dateStr: today, yesterdayStr, minutes: nowMin } = getZonedDateAndMinutes(timezone);

    const { data: shifts, error } = await supabase
      .schema('clinical')
      .from('staff_shifts')
      .select('id, user_id, shift_name, shift_window, shift_date, time_range, assigned_unit, status')
      .eq('organization_id', orgId)
      .gte('shift_date', yesterdayStr)
      .order('shift_date', { ascending: true })
      .order('time_range', { ascending: true });

    if (error) throw new InternalServerErrorException(`Failed to fetch shifts: ${error.message}`);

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

    const mapped = rows.map((r) => {
      const computedStatus = computeShiftStatus(
        r.shift_date,
        r.time_range,
        Boolean(r.user_id),
        r.status,
        today,
        yesterdayStr,
        nowMin,
      );
      return {
        id: r.id,
        userId: r.user_id,
        shiftName: r.shift_name,
        shiftWindow: r.shift_window,
        shiftDate: r.shift_date,
        timeRange: r.time_range,
        assignedUnit: r.assigned_unit,
        assignedStaff: r.user_id ? (profileMap.get(r.user_id) ?? 'Assigned Staff') : null,
        status: computedStatus,
      };
    });

    return {
      timezone,
      shifts: mapped,
    };
  }

  async createShift(
    auth: AuthContext,
    body: {
      shiftName: string;
      shiftWindow: ShiftWindow;
      shiftDate: string;
      timeRange: string;
      assignedUnit: string;
      staffUserId?: string | null;
    },
  ) {
    const orgId = this.requireOrgId(auth);
    const shiftName = body.shiftName?.trim();
    const shiftWindow = body.shiftWindow;
    const shiftDate = body.shiftDate?.trim();
    const timeRange = body.timeRange?.trim();
    const assignedUnit = body.assignedUnit?.trim();
    const staffUserId = body.staffUserId?.trim() || null;

    if (!shiftName || !shiftDate || !timeRange || !assignedUnit) {
      throw new BadRequestException('Shift name, date, time range, and care unit are required.');
    }
    if (!ALLOWED_SHIFT_WINDOWS.includes(shiftWindow)) {
      throw new BadRequestException('Invalid shiftWindow value.');
    }

    const supabase = getSupabaseAdminClient();
    if (staffUserId) {
      const { data: staffCheck } = await supabase
        .schema('public')
        .from('organization_staff')
        .select('id')
        .eq('org_id', orgId)
        .eq('user_id', staffUserId)
        .eq('employment_status', 'active')
        .maybeSingle();
      if (!staffCheck) {
        throw new BadRequestException('Selected staff member is not active in this organization.');
      }
    }

    const timezone = await this.getOrganizationTimezone(orgId);
    const { dateStr: today, yesterdayStr, minutes: nowMin } = getZonedDateAndMinutes(timezone);
    const initialStatus = computeShiftStatus(
      shiftDate,
      timeRange,
      Boolean(staffUserId),
      staffUserId ? 'upcoming' : 'unassigned',
      today,
      yesterdayStr,
      nowMin,
    );

    const { data: created, error } = await supabase
      .schema('clinical')
      .from('staff_shifts')
      .insert({
        organization_id: orgId,
        user_id: staffUserId,
        shift_name: shiftName,
        shift_window: shiftWindow,
        shift_date: shiftDate,
        time_range: timeRange,
        assigned_unit: assignedUnit,
        status: initialStatus,
      })
      .select('id, user_id, shift_name, shift_window, shift_date, time_range, assigned_unit, status')
      .single();

    if (error || !created) {
      throw new InternalServerErrorException(`Failed to create shift assignment: ${error?.message ?? 'unknown'}`);
    }

    await supabase
      .schema('audit')
      .from('audit_events')
      .insert({
        event_type: 'shift.created',
        category: 'Administrative Events',
        actor_id: auth.userId,
        actor_role: auth.role,
        organization_id: orgId,
        resource_type: 'StaffShift',
        resource_id: created.id,
        outcome: 'Success',
        metadata: { shiftWindow, shiftDate, assignedUnit, assigned: Boolean(staffUserId) },
      })
      .then(() => undefined, () => undefined);

    return created;
  }
}
