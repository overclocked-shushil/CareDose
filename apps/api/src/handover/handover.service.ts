import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  ATTENTION_MEDICATION_STATUSES,
  SHIFT_WINDOW_VALUES,
  SLM_SAFETY_BOUNDARIES,
  canTransitionHandoverStatus,
  findAttentionTerms,
  type HandoverDraft,
  type HandoverEntry,
  type ShiftWindow,
} from '@caredose/shared';
import type { AuthContext } from '../auth/auth-context';
import { AuditService } from '../audit/audit.service';
import { GatewayClient } from './gateway-client';
import { preprocessHandoverSource } from './observation-preprocessor';
import {
  InMemoryHandoverRepository,
  type HandoverAlert,
  type HandoverRepository,
  type OrgHandoverSettings,
} from './handover.repository';

function currentIstDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

@Injectable()
export class HandoverService {
  constructor(
    private readonly repo: HandoverRepository = new InMemoryHandoverRepository(),
    private readonly gateway: GatewayClient = new GatewayClient(),
    private readonly audit: AuditService = new AuditService(),
  ) {}

  async listDrafts(
    auth: AuthContext,
    filters?: { shiftWindow?: ShiftWindow; shiftDate?: string },
  ): Promise<HandoverDraft[]> {
    if (auth.role === 'super_admin') {
      throw new ForbiddenException('Platform super_admin cannot read resident handover note text');
    }

    const drafts = await this.repo.listDrafts(auth.organizationId, filters);

    if (auth.role === 'patient_family') {
      const settings = await this.repo.getOrgSettings(auth.organizationId);
      if (!settings.familyVisibleUpdates) {
        return [];
      }
      const consented = new Set(auth.consentedResidentIds ?? []);
      return drafts
        .filter((d) => d.publishedToFamily && (d.status === 'reviewed' || d.status === 'acknowledged'))
        .map((d) => ({
          ...d,
          versions: [],
          entries: d.entries
            .filter((e) => consented.has(e.residentId) && Boolean(e.familyVisibleText))
            .map((e) => ({
              residentId: e.residentId,
              bed: e.bed,
              residentDisplayName: e.residentDisplayName,
              medicationEvents: [],
              observationSummary: e.familyVisibleText ?? null,
              originalObservations: null,
              attentionKeywords: [],
              humanEdited: true,
              familyVisibleText: e.familyVisibleText,
            })),
        }))
        .filter((d) => d.entries.length > 0);
    }

    return drafts;
  }

  async getDraftById(auth: AuthContext, id: string): Promise<HandoverDraft> {
    if (auth.role === 'super_admin') {
      throw new ForbiddenException('Platform super_admin cannot read resident handover note text');
    }
    const draft = await this.repo.getDraftById(auth.organizationId, id);
    if (!draft) {
      throw new NotFoundException(`Handover ${id} not found`);
    }
    if (auth.role === 'patient_family') {
      const filtered = await this.listDrafts(auth);
      const match = filtered.find((d) => d.id === id);
      if (!match) {
        throw new NotFoundException(`Handover ${id} not found`);
      }
      return match;
    }
    return draft;
  }

  async generateDraft(
    auth: AuthContext,
    input: { shiftWindow?: ShiftWindow; shiftDate?: string },
  ): Promise<HandoverDraft> {
    if (auth.role !== 'nurse_caregiver' && auth.role !== 'org_admin') {
      throw new ForbiddenException('Only nurse_caregiver or org_admin can generate handovers');
    }

    const shiftWindow: ShiftWindow = input.shiftWindow ?? 'morning_afternoon';
    if (!SHIFT_WINDOW_VALUES.includes(shiftWindow)) {
      throw new BadRequestException(`Invalid shiftWindow: ${shiftWindow}`);
    }
    const shiftDate = input.shiftDate ?? currentIstDate();
    const orgId = auth.organizationId;

    const [globalSlmEnabled, orgSettings, sources] = await Promise.all([
      this.repo.getGlobalSlmEnabled(),
      this.repo.getOrgSettings(orgId),
      this.repo.getResidentShiftSources(orgId, shiftDate, shiftWindow),
    ]);

    const slmActive = globalSlmEnabled && orgSettings.slmEnabled;
    const preprocessedByResident = new Map<string, string>();
    const notesPayload: Array<{ residentId: string; observationText: string }> = [];

    for (const s of sources) {
      const preprocessed = preprocessHandoverSource(s);
      if (preprocessed) {
        preprocessedByResident.set(s.residentId, preprocessed);
        notesPayload.push({
          residentId: s.residentId,
          observationText: preprocessed,
        });
      }
    }

    const gatewayResults =
      slmActive && notesPayload.length > 0
        ? await this.gateway.summarizeHandover(orgId, notesPayload)
        : [];

    const summaryByResident = new Map(gatewayResults.map((r) => [r.residentId, r]));
    let fallbackUsed = false;

    const entries: HandoverEntry[] = sources.map((source) => {
      const originalObs = source.observationNotes?.trim() ? source.observationNotes : null;
      const medAttention = source.medicationEvents
        .filter((ev) => ATTENTION_MEDICATION_STATUSES.includes(ev.status))
        .map((ev) => ev.status);
      const noteAttention = originalObs ? findAttentionTerms(originalObs) : [];
      const attentionKeywords = Array.from(new Set([...noteAttention, ...medAttention]));

      if (!originalObs) {
        return {
          residentId: source.residentId,
          bed: source.bed,
          residentDisplayName: source.residentDisplayName,
          medicationEvents: source.medicationEvents,
          observationSummary: null,
          originalObservations: null,
          attentionKeywords,
          humanEdited: false,
        };
      }

      if (!slmActive) {
        fallbackUsed = true;
        return {
          residentId: source.residentId,
          bed: source.bed,
          residentDisplayName: source.residentDisplayName,
          medicationEvents: source.medicationEvents,
          observationSummary: originalObs,
          originalObservations: originalObs,
          attentionKeywords,
          aiMeta: {
            model: SLM_SAFETY_BOUNDARIES.modelId,
            generatedAt: new Date().toISOString(),
            validated: false,
            fallbackReason: 'slm_disabled',
            sourceHash: '',
          },
          humanEdited: false,
        };
      }

      const preprocessedObs = preprocessedByResident.get(source.residentId) ?? originalObs;
      const gw = summaryByResident.get(source.residentId);
      if (!gw || !gw.validated) {
        fallbackUsed = true;
      }

      return {
        residentId: source.residentId,
        bed: source.bed,
        residentDisplayName: source.residentDisplayName,
        medicationEvents: source.medicationEvents,
        observationSummary: gw ? gw.summary : preprocessedObs,
        originalObservations: originalObs,
        attentionKeywords,
        aiMeta: gw
          ? {
              model: gw.model,
              generatedAt: gw.generatedAt,
              validated: gw.validated,
              ...(gw.fallbackReason ? { fallbackReason: gw.fallbackReason } : {}),
              sourceHash: gw.sourceHash,
            }
          : undefined,
        humanEdited: false,
      };
    });

    const now = new Date().toISOString();
    const draftId = randomUUID();
    const draft: HandoverDraft = {
      id: draftId,
      organizationId: orgId,
      shiftWindow,
      shiftDate,
      status: 'draft',
      entries,
      versions: [
        {
          version: 1,
          editedBy: auth.userId,
          editedByRole: auth.role,
          editedAt: now,
          entries,
          note: 'Initial shift handover draft',
        },
      ],
      createdAt: now,
    };

    const savedDraft = await this.repo.saveDraft(draft);
    await this.repo.supersedeWindowDrafts(orgId, shiftDate, shiftWindow, savedDraft.id);

    const firstHash = entries.find((e) => e.aiMeta?.sourceHash)?.aiMeta?.sourceHash;
    await this.audit.record({
      type: 'handover.generated',
      actorId: auth.userId,
      actorRole: auth.role,
      organizationId: orgId,
      resourceId: savedDraft.id,
      sourceHash: firstHash,
      metadata: { shiftWindow, shiftDate, entryCount: entries.length },
    });

    if (fallbackUsed) {
      await this.audit.record({
        type: 'handover.fallback_used',
        actorId: auth.userId,
        actorRole: auth.role,
        organizationId: orgId,
        resourceId: savedDraft.id,
        sourceHash: firstHash,
      });
    }

    return savedDraft;
  }

  async reviewDraft(
    auth: AuthContext,
    id: string,
    input: {
      entries?: Array<{
        residentId: string;
        observationSummary?: string;
        familyVisibleText?: string;
      }>;
      note?: string;
    },
  ): Promise<HandoverDraft> {
    if (auth.role !== 'nurse_caregiver') {
      throw new ForbiddenException('Only nurse_caregiver can review a handover draft');
    }

    const existing = await this.repo.getDraftById(auth.organizationId, id);
    if (!existing) {
      throw new NotFoundException(`Handover ${id} not found`);
    }
    if (!canTransitionHandoverStatus(existing.status, 'reviewed')) {
      throw new ConflictException(`Cannot review handover in status ${existing.status}`);
    }

    const patchByResident = new Map((input.entries ?? []).map((e) => [e.residentId, e]));
    let anyHumanEdit = false;
    let anyFamilyPublished = false;

    const updatedEntries: HandoverEntry[] = existing.entries.map((entry) => {
      const patch = patchByResident.get(entry.residentId);
      if (!patch) {
        return entry;
      }

      const summaryChanged =
        typeof patch.observationSummary === 'string' &&
        patch.observationSummary.trim() !== (entry.observationSummary ?? '').trim();

      if (summaryChanged) {
        anyHumanEdit = true;
      }

      const familyText = patch.familyVisibleText?.trim();
      if (familyText) {
        anyFamilyPublished = true;
      }

      return {
        ...entry,
        observationSummary: summaryChanged
          ? patch.observationSummary!.trim()
          : entry.observationSummary,
        humanEdited: entry.humanEdited || summaryChanged,
        originalAiSummary:
          summaryChanged && !entry.originalAiSummary
            ? (entry.observationSummary ?? undefined)
            : entry.originalAiSummary,
        ...(familyText ? { familyVisibleText: familyText } : {}),
      };
    });

    const orgSettings = await this.repo.getOrgSettings(auth.organizationId);
    const shouldPublishToFamily = orgSettings.familyVisibleUpdates && anyFamilyPublished;
    const now = new Date().toISOString();
    const nextVersion = existing.versions.length + 1;

    const updated: HandoverDraft = {
      ...existing,
      status: 'reviewed',
      entries: updatedEntries,
      versions: [
        ...existing.versions,
        {
          version: nextVersion,
          editedBy: auth.userId,
          editedByRole: auth.role,
          editedAt: now,
          entries: updatedEntries,
          note: input.note ?? 'Reviewed by outgoing nurse',
        },
      ],
      reviewedBy: auth.userId,
      reviewedAt: now,
      ...(shouldPublishToFamily ? { publishedToFamily: true, publishedAt: now } : {}),
    };

    await this.repo.saveDraft(updated);

    if (anyHumanEdit) {
      await this.audit.record({
        type: 'handover.edited',
        actorId: auth.userId,
        actorRole: auth.role,
        organizationId: auth.organizationId,
        resourceId: updated.id,
        metadata: { version: nextVersion },
      });
    }

    await this.audit.record({
      type: 'handover.reviewed',
      actorId: auth.userId,
      actorRole: auth.role,
      organizationId: auth.organizationId,
      resourceId: updated.id,
      metadata: { version: nextVersion },
    });

    if (shouldPublishToFamily) {
      await this.audit.record({
        type: 'handover.published_to_family',
        actorId: auth.userId,
        actorRole: auth.role,
        organizationId: auth.organizationId,
        resourceId: updated.id,
      });
    }

    return updated;
  }

  async acknowledgeDraft(auth: AuthContext, id: string): Promise<HandoverDraft> {
    if (auth.role !== 'nurse_caregiver') {
      throw new ForbiddenException('Only nurse_caregiver can acknowledge a handover');
    }

    const existing = await this.repo.getDraftById(auth.organizationId, id);
    if (!existing) {
      throw new NotFoundException(`Handover ${id} not found`);
    }
    if (!canTransitionHandoverStatus(existing.status, 'acknowledged')) {
      throw new ConflictException(`Cannot acknowledge handover in status ${existing.status}`);
    }

    const now = new Date().toISOString();
    const updated: HandoverDraft = {
      ...existing,
      status: 'acknowledged',
      acknowledgedBy: auth.userId,
      acknowledgedAt: now,
    };

    await this.repo.saveDraft(updated);
    await this.audit.record({
      type: 'handover.acknowledged',
      actorId: auth.userId,
      actorRole: auth.role,
      organizationId: auth.organizationId,
      resourceId: updated.id,
    });

    return updated;
  }

  async summarizeNoteOnDemand(auth: AuthContext, text: string) {
    if (auth.role !== 'nurse_caregiver' && auth.role !== 'org_admin') {
      throw new ForbiddenException('Only nurse_caregiver or org_admin can summarize notes');
    }
    if (!text || !text.trim()) {
      throw new BadRequestException('text is required');
    }
    const [globalEnabled, orgSettings] = await Promise.all([
      this.repo.getGlobalSlmEnabled(),
      this.repo.getOrgSettings(auth.organizationId),
    ]);
    if (!globalEnabled || !orgSettings.slmEnabled) {
      return {
        summary: text,
        validated: false,
        fallbackReason: 'slm_disabled',
        model: SLM_SAFETY_BOUNDARIES.modelId,
        sourceHash: '',
        generatedAt: new Date().toISOString(),
      };
    }
    return this.gateway.summarizeOne(auth.organizationId, text);
  }

  async getOrgSettings(auth: AuthContext): Promise<OrgHandoverSettings> {
    if (auth.role !== 'org_admin' && auth.role !== 'nurse_caregiver') {
      throw new ForbiddenException('Not permitted to read organization handover settings');
    }
    return this.repo.getOrgSettings(auth.organizationId);
  }

  async updateOrgSettings(
    auth: AuthContext,
    patch: Partial<Omit<OrgHandoverSettings, 'organizationId'>>,
  ): Promise<OrgHandoverSettings> {
    if (auth.role !== 'org_admin') {
      throw new ForbiddenException('Only org_admin can update organization settings');
    }
    const updated = await this.repo.updateOrgSettings(auth.organizationId, patch);
    await this.audit.record({
      type: 'settings.changed',
      actorId: auth.userId,
      actorRole: auth.role,
      organizationId: auth.organizationId,
      resourceId: auth.organizationId,
      metadata: {
        slmEnabled: updated.slmEnabled,
        familyVisibleUpdates: updated.familyVisibleUpdates,
      },
    });
    return updated;
  }

  async getAuditLog(auth: AuthContext) {
    if (auth.role !== 'org_admin') {
      throw new ForbiddenException('Only org_admin can read organization audit logs');
    }
    return this.audit.listByOrganization(auth.organizationId);
  }

  async getAlerts(auth: AuthContext): Promise<HandoverAlert[]> {
    if (auth.role !== 'org_admin' && auth.role !== 'nurse_caregiver') {
      throw new ForbiddenException('Not permitted to read handover alerts');
    }
    const stored = await this.repo.listAlerts(auth.organizationId);
    const drafts = await this.repo.listDrafts(auth.organizationId);
    const thirtyMinutesAgo = Date.now() - 30 * 60_000;

    const overdueAlerts: HandoverAlert[] = drafts
      .filter(
        (d) =>
          (d.status === 'draft' || d.status === 'reviewed') &&
          new Date(d.createdAt).getTime() < thirtyMinutesAgo,
      )
      .map((d) => ({
        id: `overdue_${d.id}`,
        organizationId: d.organizationId,
        type: 'unacknowledged_overdue' as const,
        message: `Handover ${d.shiftDate} (${d.shiftWindow}) unacknowledged for >30 minutes`,
        createdAt: d.createdAt,
        resolved: false,
      }));

    return [...overdueAlerts, ...stored];
  }

  async recordGenerationFailureAlert(organizationId: string, shiftWindow: ShiftWindow) {
    return this.repo.addAlert({
      id: `fail_${Date.now()}`,
      organizationId,
      type: 'generation_failed',
      message: `SLM handover generation fell back to original notes for ${shiftWindow}`,
      createdAt: new Date().toISOString(),
      resolved: false,
    });
  }

  async getPlatformOverview(auth: AuthContext) {
    if (auth.role !== 'super_admin') {
      throw new ForbiddenException('Only super_admin can access platform SLM monitoring');
    }
    const [gatewayHealth, globalSlmEnabled, totalHandoverDrafts, totalAuditEvents, orgConfigs] =
      await Promise.all([
        this.gateway.getHealth(),
        this.repo.getGlobalSlmEnabled(),
        this.repo.countAllDrafts(),
        this.audit.countAll(),
        this.repo.listAllOrgSettings(),
      ]);

    return {
      globalSlmEnabled,
      totalOrganizationsConfigured: orgConfigs.length,
      totalHandoverDrafts,
      totalAuditEvents,
      gatewayHealth,
    };
  }

  async setGlobalSlmEnabled(auth: AuthContext, enabled: boolean) {
    if (auth.role !== 'super_admin') {
      throw new ForbiddenException('Only super_admin can toggle global slm.enabled');
    }
    const next = await this.repo.setGlobalSlmEnabled(enabled);
    await this.audit.record({
      type: 'settings.changed',
      actorId: auth.userId,
      actorRole: auth.role,
      organizationId: 'platform',
      resourceId: 'slm.enabled',
      metadata: { enabled: next },
    });
    return { slmEnabled: next };
  }
}
