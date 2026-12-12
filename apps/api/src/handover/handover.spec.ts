import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { AuthContext } from '../auth/auth-context';
import { AuditService } from '../audit/audit.service';
import { GatewayClient } from './gateway-client';
import { InMemoryHandoverRepository } from './handover.repository';
import { HandoverService } from './handover.service';
import { cleanObservationText, preprocessHandoverSource } from './observation-preprocessor';

describe('HandoverService (RBAC, Tenant Isolation, Versioning & Family Gating)', () => {
  let repo: InMemoryHandoverRepository;
  let audit: AuditService;
  let gateway: GatewayClient;
  let service: HandoverService;

  const orgANurse: AuthContext = {
    userId: 'nurse-a1',
    role: 'nurse_caregiver',
    organizationId: 'org-ananda-blr',
  };
  const orgBNurse: AuthContext = {
    userId: 'nurse-b1',
    role: 'nurse_caregiver',
    organizationId: 'org-seva-mys',
  };
  const orgAAdmin: AuthContext = {
    userId: 'admin-a1',
    role: 'org_admin',
    organizationId: 'org-ananda-blr',
  };
  const superAdmin: AuthContext = {
    userId: 'super-1',
    role: 'super_admin',
    organizationId: 'platform',
  };
  const orgAFamily: AuthContext = {
    userId: 'fam-a1',
    role: 'patient_family',
    organizationId: 'org-ananda-blr',
    consentedResidentIds: ['res-a'],
  };

  beforeEach(() => {
    repo = new InMemoryHandoverRepository();
    audit = new AuditService();
    gateway = {
      summarizeOne: jest.fn(async (_orgId: string, text: string) => ({
        summary: text.slice(0, 40),
        validated: true,
        model: 'Falconsai/medical_summarization',
        sourceHash: 'hash-1',
        generatedAt: new Date().toISOString(),
      })),
      summarizeHandover: jest.fn(
        async (_orgId: string, entries: Array<{ residentId: string; observationText: string }>) =>
          entries.map((e) => ({
            residentId: e.residentId,
            summary: e.observationText.slice(0, 40),
            validated: true,
            model: 'Falconsai/medical_summarization',
            sourceHash: `hash-${e.residentId}`,
            generatedAt: new Date().toISOString(),
          })),
      ),
      getHealth: jest.fn(async () => ({
        status: 'ok',
        circuitState: 'closed',
        requestCount: 1,
        fallbackRate: 0,
        p50LatencyMs: 10,
        p95LatencyMs: 20,
      })),
    } as unknown as GatewayClient;

    service = new HandoverService(repo, gateway, audit);
  });

  it('enforces tenant isolation across two organizations', async () => {
    const draftA = await service.generateDraft(orgANurse, {
      shiftWindow: 'morning_afternoon',
      shiftDate: '2026-12-06',
    });

    const listB = await service.listDrafts(orgBNurse);
    expect(listB).toHaveLength(0);

    await expect(service.getDraftById(orgBNurse, draftA.id)).rejects.toThrow();
  });

  it('marks older drafts superseded on regeneration for the same window', async () => {
    const first = await service.generateDraft(orgANurse, {
      shiftWindow: 'morning_afternoon',
      shiftDate: '2026-12-06',
    });
    const second = await service.generateDraft(orgANurse, {
      shiftWindow: 'morning_afternoon',
      shiftDate: '2026-12-06',
    });

    const refreshedFirst = await service.getDraftById(orgANurse, first.id);
    expect(refreshedFirst.status).toBe('superseded');
    expect(second.status).toBe('draft');
  });

  it('preserves append-only versions and originalAiSummary on human edit and enforces state machine', async () => {
    const draft = await service.generateDraft(orgANurse, {
      shiftWindow: 'morning_afternoon',
      shiftDate: '2026-12-06',
    });

    await expect(service.acknowledgeDraft(orgANurse, draft.id)).rejects.toThrow(ConflictException);

    const reviewed = await service.reviewDraft(orgANurse, draft.id, {
      entries: [
        {
          residentId: 'res-a',
          observationSummary: 'Edited by nurse: walked at 09:30, refused 13:00 tablet.',
          familyVisibleText: 'Resident A had a calm morning and walked in the courtyard.',
        },
      ],
    });

    expect(reviewed.status).toBe('reviewed');
    expect(reviewed.versions).toHaveLength(2);
    const editedEntry = reviewed.entries.find((e) => e.residentId === 'res-a')!;
    expect(editedEntry.humanEdited).toBe(true);
    expect(editedEntry.originalAiSummary).toBeDefined();

    const acknowledged = await service.acknowledgeDraft(orgANurse, draft.id);
    expect(acknowledged.status).toBe('acknowledged');
  });

  it('enforces role guards for super_admin, org_admin, and patient_family', async () => {
    const draft = await service.generateDraft(orgANurse, {
      shiftWindow: 'morning_afternoon',
      shiftDate: '2026-12-06',
    });
    await service.reviewDraft(orgANurse, draft.id, {
      entries: [{ residentId: 'res-a', familyVisibleText: 'Approved family update.' }],
    });

    // super_admin cannot read note text
    await expect(service.listDrafts(superAdmin)).rejects.toThrow(ForbiddenException);
    const platformStats = await service.getPlatformOverview(superAdmin);
    expect(platformStats.totalHandoverDrafts).toBe(1);

    // family sees nothing when org familyVisibleUpdates is OFF (default)
    expect(await service.listDrafts(orgAFamily)).toEqual([]);

    // org_admin enables familyVisibleUpdates -> family sees only consented resident's approved text, no keywords
    await service.updateOrgSettings(orgAAdmin, { familyVisibleUpdates: true });
    const draft2 = await service.generateDraft(orgANurse, {
      shiftWindow: 'afternoon_night',
      shiftDate: '2026-12-06',
    });
    await service.reviewDraft(orgANurse, draft2.id, {
      entries: [{ residentId: 'res-a', familyVisibleText: 'Approved family update 2.' }],
    });
    const familyList = await service.listDrafts(orgAFamily);
    expect(familyList).toHaveLength(1);
    expect(familyList[0].entries).toHaveLength(1);
    expect(familyList[0].entries[0].attentionKeywords).toEqual([]);
    expect(familyList[0].entries[0].familyVisibleText).toBe('Approved family update 2.');
  });

  it('preprocesses MAR events into factual de-identified prose and strips pasted templates & PII', () => {
    const cleaned = cleanObservationText(
      '>> Organization: Sunrise Old Age Care Home\n>> Total residents: 24\nResident CD-YG3M-IXY6-DHLR accepted the medication. Contact test@example.com or 9876543210.',
    );
    expect(cleaned).not.toContain('Sunrise Old Age Care Home');
    expect(cleaned).not.toContain('CD-YG3M-IXY6-DHLR');
    expect(cleaned).not.toContain('test@example.com');
    expect(cleaned).not.toContain('9876543210');

    const prose = preprocessHandoverSource({
      residentId: 'CD-YG3M-IXY6-DHLR',
      bed: 'Room 13 · Bed 10',
      residentDisplayName: 'Test Resident',
      observationNotes: null,
      medicationEvents: [
        {
          id: 'ev-1',
          medicationName: 'Dolo',
          doseLabel: '1 Tablet',
          scheduledAt: '2026-12-09T03:43:00+00:00',
          recordedAt: '2026-12-09T03:45:00+00:00',
          status: 'refused',
          note: 'Resident declined the scheduled medication.',
        },
        {
          id: 'ev-2',
          medicationName: 'Dolo',
          doseLabel: '1 Tablet',
          scheduledAt: '2026-12-09T08:30:00+00:00',
          recordedAt: '2026-12-09T08:35:00+00:00',
          status: 'delayed',
          note: 'Resident was resting after physiotherapy.',
        },
      ],
    });
    expect(prose).toContain('Scheduled Dolo (1 Tablet) was refused');
    expect(prose).toContain('Resident declined the scheduled medication.');
    expect(prose).toContain('Scheduled Dolo (1 Tablet) administration was delayed');
    expect(prose).toContain('Resident was resting after physiotherapy.');
  });

  test('preprocessHandoverSource deduplicates repeated operational notes across multiple MAR events while preserving unique timestamps', () => {
    const sharedNote =
      'During the morning shift, medication administration records were updated. Paracetamol inventory has fallen below its configured reorder threshold. No additional incidents were reported.';
    const prose = preprocessHandoverSource({
      residentId: 'CD-YG3M-IXY6-DHLR',
      residentDisplayName: 'susil',
      bed: 'Room 13 · Bed 10',
      observationNotes: null,
      medicationEvents: [
        {
          id: 'ev-a',
          medicationName: 'Dolo',
          doseLabel: '1 Tablet',
          scheduledAt: '2026-12-11T23:00:00+00:00',
          recordedAt: '2026-12-11T23:06:14+00:00',
          status: 'administered',
          note: 'Resident was alert and cooperative.',
        },
        {
          id: 'ev-b',
          medicationName: 'Dolo',
          doseLabel: '1 Tablet',
          scheduledAt: '2026-12-11T20:10:00+00:00',
          recordedAt: '2026-12-11T20:22:54+00:00',
          status: 'administered',
          note: sharedNote,
        },
        {
          id: 'ev-c',
          medicationName: 'Dolo1',
          doseLabel: '1 Tablet',
          scheduledAt: '2026-12-11T20:12:00+00:00',
          recordedAt: '2026-12-11T20:12:33+00:00',
          status: 'administered',
          note: sharedNote,
        },
      ],
    });

    expect(prose).toContain('Scheduled Dolo (1 Tablet) was administered at 04:36 IST.');
    expect(prose).toContain('Scheduled Dolo (1 Tablet) was administered at 01:52 IST.');
    expect(prose).toContain('Scheduled Dolo1 (1 Tablet) was administered at 01:42 IST.');
    const inventoryMatches = prose?.match(/Paracetamol inventory has fallen below its configured reorder threshold\./g) ?? [];
    expect(inventoryMatches).toHaveLength(1);
  });
});
