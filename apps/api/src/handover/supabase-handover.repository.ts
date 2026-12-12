import { Injectable, InternalServerErrorException } from '@nestjs/common';
import type {
  AiSummaryMeta,
  HandoverDraft,
  HandoverEntry,
  HandoverStatus,
  HandoverVersion,
  MedicationEventRecord,
  ShiftWindow,
} from '@caredose/shared';
import { decryptVaultFields } from '../auth/identity-vault.crypto';
import { getSupabaseAdminClient } from '../auth/supabase-admin';
import { maskHealthId } from '../people/health-id';
import type {
  HandoverAlert,
  HandoverRepository,
  OrgHandoverSettings,
  ResidentShiftSource,
} from './handover.repository';

function defaultSettings(organizationId: string): OrgHandoverSettings {
  return {
    organizationId,
    slmEnabled: true,
    familyVisibleUpdates: false,
    shiftStartHoursIst: [7, 14, 21],
  };
}

@Injectable()
export class SupabaseHandoverRepository implements HandoverRepository {
  private async loadEntriesAndVersions(
    organizationId: string,
    draftIds: string[],
  ): Promise<{
    entriesByDraft: Map<string, HandoverEntry[]>;
    versionsByDraft: Map<string, HandoverVersion[]>;
  }> {
    const entriesByDraft = new Map<string, HandoverEntry[]>();
    const versionsByDraft = new Map<string, HandoverVersion[]>();
    if (draftIds.length === 0) return { entriesByDraft, versionsByDraft };

    const supabase = getSupabaseAdminClient();
    const [{ data: entryRows }, { data: versionRows }, { data: patientRows }, { data: identities }] =
      await Promise.all([
        supabase
          .schema('clinical')
          .from('handover_entries')
          .select(
            'draft_id, health_id, medication_events, deidentified_summary, observation_source_hash, attention_keywords, ai_meta, human_edited, original_ai_summary, family_visible_text',
          )
          .eq('organization_id', organizationId)
          .in('draft_id', draftIds),
        supabase
          .schema('clinical')
          .from('handover_versions')
          .select('draft_id, version, edited_by, edited_by_role, edited_at, entries, note')
          .eq('organization_id', organizationId)
          .in('draft_id', draftIds)
          .order('version', { ascending: true }),
        supabase
          .schema('clinical')
          .from('patient_records')
          .select('health_id, room_number, bed_number')
          .eq('org_id', organizationId),
        supabase
          .schema('identity_vault')
          .from('patient_identities')
          .select('health_id, preferred_name_enc, full_legal_name_enc, dek_wrapped')
          .eq('org_id', organizationId),
      ]);

    const roomByHealthId = new Map<string, string>();
    for (const p of (patientRows ?? []) as Array<{
      health_id: string;
      room_number: string;
      bed_number: string;
    }>) {
      roomByHealthId.set(p.health_id, `Room ${p.room_number} · Bed ${p.bed_number}`);
    }

    const nameByHealthId = new Map<string, string>();
    for (const idRow of (identities ?? []) as Array<{
      health_id: string;
      preferred_name_enc: string | Buffer;
      full_legal_name_enc: string | Buffer;
      dek_wrapped: string | Buffer;
    }>) {
      try {
        const dec = decryptVaultFields(
          { preferredName: idRow.preferred_name_enc, fullLegalName: idRow.full_legal_name_enc },
          idRow.dek_wrapped,
        );
        nameByHealthId.set(
          idRow.health_id,
          dec.preferredName || dec.fullLegalName || maskHealthId(idRow.health_id),
        );
      } catch {
        nameByHealthId.set(idRow.health_id, maskHealthId(idRow.health_id));
      }
    }

    for (const v of (versionRows ?? []) as Array<{
      draft_id: string;
      version: number;
      edited_by: string | null;
      edited_by_role: HandoverVersion['editedByRole'];
      edited_at: string;
      entries: HandoverEntry[];
      note: string | null;
    }>) {
      const list = versionsByDraft.get(v.draft_id) ?? [];
      list.push({
        version: v.version,
        editedAt: v.edited_at,
        editedBy: v.edited_by ?? 'system',
        editedByRole: v.edited_by_role,
        entries: v.entries ?? [],
        note: v.note ?? undefined,
      });
      versionsByDraft.set(v.draft_id, list);
    }

    for (const row of (entryRows ?? []) as Array<{
      draft_id: string;
      health_id: string;
      medication_events: MedicationEventRecord[];
      deidentified_summary: string | null;
      observation_source_hash: string | null;
      attention_keywords: string[];
      ai_meta: AiSummaryMeta | null;
      human_edited: boolean;
      original_ai_summary: string | null;
      family_visible_text: string | null;
    }>) {
      const draftVersions = versionsByDraft.get(row.draft_id) ?? [];
      const latestVersion = draftVersions[draftVersions.length - 1];
      const versionEntry = latestVersion?.entries.find((e) => e.residentId === row.health_id);
      const medEventNotes = (row.medication_events ?? [])
        .map((ev) => ev.note?.trim())
        .filter((n): n is string => Boolean(n))
        .join(' ');
      const resolvedOriginalObservations =
        versionEntry?.originalObservations ?? (medEventNotes || null);

      const list = entriesByDraft.get(row.draft_id) ?? [];
      list.push({
        residentId: row.health_id,
        bed: roomByHealthId.get(row.health_id) ?? 'Assigned Bed',
        residentDisplayName: nameByHealthId.get(row.health_id) ?? maskHealthId(row.health_id),
        medicationEvents: row.medication_events ?? [],
        observationSummary: row.deidentified_summary,
        originalObservations: resolvedOriginalObservations,
        attentionKeywords: row.attention_keywords ?? [],
        aiMeta: row.ai_meta ?? undefined,
        humanEdited: row.human_edited,
        originalAiSummary: row.original_ai_summary ?? undefined,
        familyVisibleText: row.family_visible_text ?? undefined,
      });
      entriesByDraft.set(row.draft_id, list);
    }

    return { entriesByDraft, versionsByDraft };
  }

  async listDrafts(
    organizationId: string,
    filters?: { shiftWindow?: ShiftWindow; shiftDate?: string },
  ): Promise<HandoverDraft[]> {
    const supabase = getSupabaseAdminClient();
    let query = supabase
      .schema('clinical')
      .from('handover_drafts')
      .select(
        'id, organization_id, shift_window, shift_date, status, reviewed_by, reviewed_at, acknowledged_by, acknowledged_at, published_to_family, published_at, created_at',
      )
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false });

    if (filters?.shiftWindow) {
      query = query.eq('shift_window', filters.shiftWindow);
    }
    if (filters?.shiftDate) {
      query = query.eq('shift_date', filters.shiftDate);
    }

    const { data, error } = await query;
    if (error) {
      throw new InternalServerErrorException(`Failed to list handover drafts: ${error.message}`);
    }

    const rows = (data ?? []) as Array<{
      id: string;
      organization_id: string;
      shift_window: ShiftWindow;
      shift_date: string;
      status: HandoverStatus;
      reviewed_by: string | null;
      reviewed_at: string | null;
      acknowledged_by: string | null;
      acknowledged_at: string | null;
      published_to_family: boolean;
      published_at: string | null;
      created_at: string;
    }>;

    const { entriesByDraft, versionsByDraft } = await this.loadEntriesAndVersions(
      organizationId,
      rows.map((r) => r.id),
    );

    return rows.map((r) => ({
      id: r.id,
      organizationId: r.organization_id,
      shiftWindow: r.shift_window,
      shiftDate: r.shift_date,
      status: r.status,
      createdAt: r.created_at,
      reviewedBy: r.reviewed_by ?? undefined,
      reviewedAt: r.reviewed_at ?? undefined,
      acknowledgedBy: r.acknowledged_by ?? undefined,
      acknowledgedAt: r.acknowledged_at ?? undefined,
      publishedToFamily: r.published_to_family,
      publishedAt: r.published_at ?? undefined,
      entries: entriesByDraft.get(r.id) ?? [],
      versions: versionsByDraft.get(r.id) ?? [],
    }));
  }

  async getDraftById(organizationId: string, id: string): Promise<HandoverDraft | null> {
    const drafts = await this.listDrafts(organizationId);
    return drafts.find((d) => d.id === id) ?? null;
  }

  async saveDraft(draft: HandoverDraft): Promise<HandoverDraft> {
    const supabase = getSupabaseAdminClient();
    const { data: savedRow, error: draftError } = await supabase
      .schema('clinical')
      .from('handover_drafts')
      .upsert(
        {
          ...(draft.id ? { id: draft.id } : {}),
          organization_id: draft.organizationId,
          shift_window: draft.shiftWindow,
          shift_date: draft.shiftDate,
          status: draft.status,
          reviewed_by: draft.reviewedBy ?? null,
          reviewed_at: draft.reviewedAt ?? null,
          acknowledged_by: draft.acknowledgedBy ?? null,
          acknowledged_at: draft.acknowledgedAt ?? null,
          published_to_family: draft.publishedToFamily ?? false,
          published_at: draft.publishedAt ?? null,
          created_at: draft.createdAt,
        },
        { onConflict: 'id' },
      )
      .select('id')
      .single();

    if (draftError || !savedRow?.id) {
      throw new InternalServerErrorException(
        `Failed to save handover draft: ${draftError?.message ?? 'missing draft id'}`,
      );
    }

    const persistedDraftId = savedRow.id as string;

    for (const entry of draft.entries) {
      const { error: entryError } = await supabase
        .schema('clinical')
        .from('handover_entries')
        .upsert(
          {
            draft_id: persistedDraftId,
            organization_id: draft.organizationId,
            health_id: entry.residentId,
            medication_events: entry.medicationEvents,
            deidentified_summary: entry.observationSummary,
            observation_source_hash: entry.aiMeta?.sourceHash ?? null,
            attention_keywords: entry.attentionKeywords,
            ai_meta: entry.aiMeta ?? null,
            human_edited: entry.humanEdited,
            original_ai_summary: entry.originalAiSummary,
            family_visible_text: entry.familyVisibleText,
            pii_scrubbed: true,
          },
          { onConflict: 'draft_id,health_id' },
        );

      if (entryError) {
        throw new InternalServerErrorException(`Failed to save handover entry: ${entryError.message}`);
      }
    }

    if (draft.versions.length > 0) {
      const { data: existingVersions, error: verReadErr } = await supabase
        .schema('clinical')
        .from('handover_versions')
        .select('version')
        .eq('draft_id', persistedDraftId);
      if (verReadErr) {
        throw new InternalServerErrorException(
          `Failed to load handover versions: ${verReadErr.message}`,
        );
      }
      const existingSet = new Set(
        ((existingVersions ?? []) as Array<{ version: number }>).map((v) => v.version),
      );

      for (const v of draft.versions) {
        if (!existingSet.has(v.version)) {
          const { error: verInsertErr } = await supabase
            .schema('clinical')
            .from('handover_versions')
            .insert({
              draft_id: persistedDraftId,
              organization_id: draft.organizationId,
              version: v.version,
              edited_by: v.editedBy === 'system' ? null : v.editedBy,
              edited_by_role: v.editedByRole,
              edited_at: v.editedAt,
              entries: v.entries,
              note: v.note ?? null,
            });
          if (verInsertErr) {
            throw new InternalServerErrorException(
              `Failed to save handover version: ${verInsertErr.message}`,
            );
          }
        }
      }
    }

    return {
      ...draft,
      id: persistedDraftId,
    };
  }

  async supersedeWindowDrafts(
    organizationId: string,
    shiftDate: string,
    shiftWindow: ShiftWindow,
    exceptId: string,
  ): Promise<void> {
    const supabase = getSupabaseAdminClient();
    const { error } = await supabase
      .schema('clinical')
      .from('handover_drafts')
      .update({ status: 'superseded' })
      .eq('organization_id', organizationId)
      .eq('shift_date', shiftDate)
      .eq('shift_window', shiftWindow)
      .neq('id', exceptId)
      .neq('status', 'superseded');
    if (error) {
      throw new InternalServerErrorException(
        `Failed to supersede previous handover drafts: ${error.message}`,
      );
    }
  }

  async getOrgSettings(organizationId: string): Promise<OrgHandoverSettings> {
    const supabase = getSupabaseAdminClient();
    const { data } = await supabase
      .schema('public')
      .from('organization_settings')
      .select('slm_enabled, family_visible_updates, shift_start_hours_ist')
      .eq('organization_id', organizationId)
      .maybeSingle();

    if (!data) return defaultSettings(organizationId);
    const hours = (data.shift_start_hours_ist as number[] | null) ?? [7, 14, 21];
    return {
      organizationId,
      slmEnabled: Boolean(data.slm_enabled),
      familyVisibleUpdates: Boolean(data.family_visible_updates),
      shiftStartHoursIst: [hours[0] ?? 7, hours[1] ?? 14, hours[2] ?? 21],
    };
  }

  async updateOrgSettings(
    organizationId: string,
    patch: Partial<Omit<OrgHandoverSettings, 'organizationId'>>,
  ): Promise<OrgHandoverSettings> {
    const current = await this.getOrgSettings(organizationId);
    const next: OrgHandoverSettings = { ...current, ...patch, organizationId };
    const supabase = getSupabaseAdminClient();
    await supabase
      .schema('public')
      .from('organization_settings')
      .upsert(
        {
          organization_id: organizationId,
          slm_enabled: next.slmEnabled,
          family_visible_updates: next.familyVisibleUpdates,
          shift_start_hours_ist: next.shiftStartHoursIst,
        },
        { onConflict: 'organization_id' },
      );
    return next;
  }

  async listAllOrgSettings(): Promise<OrgHandoverSettings[]> {
    const supabase = getSupabaseAdminClient();
    const { data } = await supabase
      .schema('public')
      .from('organization_settings')
      .select('organization_id, slm_enabled, family_visible_updates, shift_start_hours_ist');

    return ((data ?? []) as Array<{
      organization_id: string;
      slm_enabled: boolean;
      family_visible_updates: boolean;
      shift_start_hours_ist: number[] | null;
    }>).map((d) => ({
      organizationId: d.organization_id,
      slmEnabled: d.slm_enabled,
      familyVisibleUpdates: d.family_visible_updates,
      shiftStartHoursIst: [
        d.shift_start_hours_ist?.[0] ?? 7,
        d.shift_start_hours_ist?.[1] ?? 14,
        d.shift_start_hours_ist?.[2] ?? 21,
      ],
    }));
  }

  async getResidentShiftSources(
    organizationId: string,
    shiftDate: string,
    _shiftWindow: ShiftWindow,
  ): Promise<ResidentShiftSource[]> {
    const supabase = getSupabaseAdminClient();
    const { data: patients } = await supabase
      .schema('clinical')
      .from('patient_records')
      .select('health_id, room_number, bed_number')
      .eq('org_id', organizationId)
      .neq('patient_status', 'discharged');

    const rows = (patients ?? []) as Array<{
      health_id: string;
      room_number: string;
      bed_number: string;
    }>;
    if (rows.length === 0) return [];

    const healthIds = rows.map((r) => r.health_id);
    const dayStart = `${shiftDate}T00:00:00+05:30`;
    const dayEnd = `${shiftDate}T23:59:59+05:30`;

    const [{ data: identities }, { data: marEvents }] = await Promise.all([
      supabase
        .schema('identity_vault')
        .from('patient_identities')
        .select('health_id, preferred_name_enc, full_legal_name_enc, dek_wrapped')
        .eq('org_id', organizationId)
        .in('health_id', healthIds),
      supabase
        .schema('clinical')
        .from('medication_administration_events')
        .select('id, health_id, medication_name, dose_label, scheduled_at, recorded_at, recorded_by, status, operational_notes')
        .eq('organization_id', organizationId)
        .in('health_id', healthIds)
        .gte('scheduled_at', dayStart)
        .lte('scheduled_at', dayEnd)
        .order('recorded_at', { ascending: false }),
    ]);

    const nameMap = new Map<string, string>();
    for (const idRow of (identities ?? []) as Array<{
      health_id: string;
      preferred_name_enc: string | Buffer;
      full_legal_name_enc: string | Buffer;
      dek_wrapped: string | Buffer;
    }>) {
      try {
        const dec = decryptVaultFields(
          { preferredName: idRow.preferred_name_enc, fullLegalName: idRow.full_legal_name_enc },
          idRow.dek_wrapped,
        );
        nameMap.set(
          idRow.health_id,
          dec.preferredName || dec.fullLegalName || maskHealthId(idRow.health_id),
        );
      } catch {
        nameMap.set(idRow.health_id, maskHealthId(idRow.health_id));
      }
    }

    const staffIds = Array.from(
      new Set(
        ((marEvents ?? []) as Array<{ recorded_by?: string | null }>)
          .map((ev) => ev.recorded_by)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    const staffNameMap = new Map<string, string>();
    if (staffIds.length > 0) {
      const { data: staffProfiles } = await supabase
        .schema('public')
        .from('user_profiles')
        .select('id, display_name')
        .in('id', staffIds);
      for (const p of (staffProfiles ?? []) as Array<{ id: string; display_name: string }>) {
        staffNameMap.set(p.id, p.display_name);
      }
    }

    const eventsByHealth = new Map<string, MedicationEventRecord[]>();
    const notesByHealth = new Map<string, string[]>();
    for (const ev of (marEvents ?? []) as Array<{
      id: string;
      health_id: string;
      medication_name: string;
      dose_label: string;
      scheduled_at: string;
      recorded_at: string | null;
      recorded_by: string | null;
      status: MedicationEventRecord['status'];
      operational_notes: string | null;
    }>) {
      const list = eventsByHealth.get(ev.health_id) ?? [];
      list.push({
        id: ev.id,
        medicationName: ev.medication_name,
        doseLabel: ev.dose_label,
        scheduledAt: ev.scheduled_at,
        recordedAt: ev.recorded_at ?? undefined,
        recordedBy: ev.recorded_by ? (staffNameMap.get(ev.recorded_by) ?? 'Staff') : undefined,
        status: ev.status,
        note: ev.operational_notes ?? undefined,
      });
      eventsByHealth.set(ev.health_id, list);

      if (ev.operational_notes?.trim()) {
        const nList = notesByHealth.get(ev.health_id) ?? [];
        nList.push(ev.operational_notes.trim());
        notesByHealth.set(ev.health_id, nList);
      }
    }

    return rows.map((r) => {
      const notes = notesByHealth.get(r.health_id);
      return {
        residentId: r.health_id,
        bed: `Room ${r.room_number} · Bed ${r.bed_number}`,
        residentDisplayName: nameMap.get(r.health_id) ?? maskHealthId(r.health_id),
        medicationEvents: eventsByHealth.get(r.health_id) ?? [],
        observationNotes: notes && notes.length > 0 ? notes.join('\n') : null,
      };
    });
  }

  async addAlert(alert: HandoverAlert): Promise<HandoverAlert> {
    const supabase = getSupabaseAdminClient();
    await supabase.schema('clinical').from('operational_alerts').insert({
      id: alert.id,
      organization_id: alert.organizationId,
      category: alert.type,
      severity: alert.type === 'generation_failed' ? 'error' : 'warning',
      title:
        alert.type === 'generation_failed'
          ? 'Handover Generation Failed'
          : 'Unacknowledged Handover Overdue',
      target_reference: alert.organizationId,
      detail: alert.message,
      status: alert.resolved ? 'resolved' : 'open',
      created_at: alert.createdAt,
    });
    return alert;
  }

  async listAlerts(organizationId: string): Promise<HandoverAlert[]> {
    const supabase = getSupabaseAdminClient();
    const { data } = await supabase
      .schema('clinical')
      .from('operational_alerts')
      .select('id, organization_id, category, detail, created_at, status')
      .eq('organization_id', organizationId)
      .in('category', ['generation_failed', 'unacknowledged_overdue'])
      .order('created_at', { ascending: false });

    return ((data ?? []) as Array<{
      id: string;
      organization_id: string;
      category: 'generation_failed' | 'unacknowledged_overdue';
      detail: string;
      created_at: string;
      status: string;
    }>).map((a) => ({
      id: a.id,
      organizationId: a.organization_id,
      type: a.category,
      message: a.detail,
      createdAt: a.created_at,
      resolved: a.status === 'resolved',
    }));
  }

  async countAllDrafts(): Promise<number> {
    const supabase = getSupabaseAdminClient();
    const { count } = await supabase
      .schema('clinical')
      .from('handover_drafts')
      .select('id', { count: 'exact', head: true });
    return count ?? 0;
  }

  async getGlobalSlmEnabled(): Promise<boolean> {
    const supabase = getSupabaseAdminClient();
    const { data } = await supabase
      .schema('public')
      .from('platform_config')
      .select('slm_enabled')
      .eq('id', 'global')
      .maybeSingle();

    if (data && typeof data.slm_enabled === 'boolean') {
      return data.slm_enabled;
    }
    return process.env.SLM_ENABLED !== 'false';
  }

  async setGlobalSlmEnabled(enabled: boolean): Promise<boolean> {
    const supabase = getSupabaseAdminClient();
    await supabase
      .schema('public')
      .from('platform_config')
      .upsert(
        {
          id: 'global',
          slm_enabled: enabled,
        },
        { onConflict: 'id' },
      );
    return enabled;
  }
}
