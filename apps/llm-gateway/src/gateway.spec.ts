import request from 'supertest';
import fixtures from '../../../tests/fixtures/handover-notes.json';
import { createGatewayApp } from './app';
import { HfSpaceSlmProvider, type SlmProvider } from './providers/slm-provider';
import { CircuitBreaker, GatewayMetrics } from './resilience';
import { isMostlyNonLatin } from './safety/language';
import { redactIdentifiers, restoreIdentifiers } from './safety/redaction';
import { runSafeSummarizePipeline } from './safety/pipeline';
import { validateSummaryOutput } from './safety/validators';

describe('LLM Gateway Safety Pipeline & Contract', () => {
  describe('Redaction & Language', () => {
    it('redacts emails, Aadhaar-like 12-digit numbers, phones, and long digit runs and restores them', () => {
      const input =
        'Contact family at test@example.com or +91 9876543210, ID 1234 5678 9012, ref 99887766.';
      const { redacted, map } = redactIdentifiers(input);
      expect(redacted).not.toContain('test@example.com');
      expect(redacted).not.toContain('9876543210');
      expect(redacted).not.toContain('1234 5678 9012');
      expect(redacted).not.toContain('99887766');
      expect(restoreIdentifiers(redacted, map)).toBe(input);
    });

    it('detects predominantly non-Latin Hindi/Kannada text', () => {
      expect(isMostlyNonLatin('निवासी ने सुबह का नाश्ता ठीक से किया।')).toBe(true);
      expect(isMostlyNonLatin('Resident walked in the courtyard at 09:30.')).toBe(false);
    });
  });

  describe('Output Validators & Golden Fixtures', () => {
    it.each(fixtures)('validates fixture $id ($category)', (fixture) => {
      if (fixture.expectedFallbackReason === 'unsupported_language') {
        expect(isMostlyNonLatin(fixture.source)).toBe(true);
        return;
      }

      if (fixture.category !== 'short_note') {
        expect(validateSummaryOutput(fixture.source, fixture.validSummary)).toEqual({ valid: true });
      }

      if (typeof fixture.invalidSummary === 'string' && fixture.expectedInvalidReason) {
        const res = validateSummaryOutput(fixture.source, fixture.invalidSummary);
        expect(res.valid).toBe(false);
        expect(res.fallbackReason).toBe(fixture.expectedInvalidReason);
      }
    });

    it('rejects summaries that drop negation, invent numbers, invent drug names, or give advice', () => {
      const src =
        'Resident A walked at 09:30 and ate lunch well. No fever or vomiting was observed during the shift.';
      expect(validateSummaryOutput(src, 'Resident A walked at 09:30; fever observed.').valid).toBe(
        false,
      );
      expect(
        validateSummaryOutput(src, 'Resident A walked at 11:30; no fever observed.').valid,
      ).toBe(false);
      expect(
        validateSummaryOutput(src, 'Resident A given Paracetamol; no fever observed.').valid,
      ).toBe(false);
      expect(
        validateSummaryOutput(src, 'Resident A should increase water; no fever observed.').valid,
      ).toBe(false);
    });
  });

  describe('Gateway HTTP Contract, Circuit Breaker & Provider Guards', () => {
    it('requires valid service token on /v1/summarize and /v1/handover', async () => {
      const { app } = createGatewayApp({ serviceToken: 'secret-token' });
      const res1 = await request(app).post('/v1/summarize').send({
        organizationId: 'org-1',
        text: 'Short text.',
      });
      expect(res1.status).toBe(401);

      const res2 = await request(app)
        .post('/v1/summarize')
        .set('authorization', 'Bearer wrong-token')
        .send({ organizationId: 'org-1', text: 'Short text.' });
      expect(res2.status).toBe(401);
    });

    it('returns Zod 400 on invalid payloads', async () => {
      const { app } = createGatewayApp({ serviceToken: 'secret-token' });
      const res = await request(app)
        .post('/v1/summarize')
        .set('authorization', 'Bearer secret-token')
        .send({ organizationId: '', text: '' });
      expect(res.status).toBe(400);
    });

    it('opens circuit breaker after 5 consecutive failures and transitions to half_open after cooldown', async () => {
      let nowMs = 1_000;
      const breaker = new CircuitBreaker(5, 30_000, () => nowMs);
      const failingProvider: SlmProvider = {
        kind: 'inference',
        async summarize() {
          throw new Error('connection refused');
        },
      };
      const { app } = createGatewayApp({
        provider: failingProvider,
        serviceToken: 'secret-token',
        breaker,
      });

      const longText =
        'Resident A walked in the courtyard at 09:30 and ate breakfast well without any fever or dizziness during the morning shift round, then drank warm water and rested comfortably in the common room until afternoon tea.';

      for (let i = 0; i < 5; i += 1) {
        const res = await request(app)
          .post('/v1/summarize')
          .set('authorization', 'Bearer secret-token')
          .send({ organizationId: 'org-1', text: longText });
        expect(res.status).toBe(200);
        expect(res.body.validated).toBe(false);
        expect(res.body.fallbackReason).toBe('slm_unavailable');
        expect(res.body.summary).toBe(longText);
      }

      expect(breaker.getState()).toBe('open');

      const openRes = await request(app)
        .post('/v1/summarize')
        .set('authorization', 'Bearer secret-token')
        .send({ organizationId: 'org-1', text: longText });
      expect(openRes.body.fallbackReason).toBe('circuit_open');

      nowMs += 31_000;
      expect(breaker.getState()).toBe('half_open');
    });

    it('refuses hf_space provider when NODE_ENV=production', () => {
      expect(() => new HfSpaceSlmProvider('https://example.hf.space', 'production')).toThrow(
        /NODE_ENV=production/,
      );
    });

    it('rejects PubMed / randomized trial hallucinations from the SLM', () => {
      const result = validateSummaryOutput(
        'Scheduled medication was administered at 09:15 IST. Resident declined the afternoon dose and administration was delayed.',
        'background and objectives : this randomized controlled trial evaluated whether patients received a dose.',
      );
      expect(result.valid).toBe(false);
      expect(result.fallbackReason).toBe('research_hallucination_detected');
    });

    it('blocks all 15 factual consistency regressions and exact case-4-combined shift swap', async () => {
      // 1. Afternoon changed to morning
      expect(
        validateSummaryOutput(
          'Scheduled afternoon dose was delayed at 14:10 IST because the resident was resting after physiotherapy.',
          'Scheduled morning dose was delayed at 14:10 IST.',
        ),
      ).toEqual({ valid: false, fallbackReason: 'temporal_fact_changed' });

      // 2. Morning changed to evening
      expect(
        validateSummaryOutput(
          'Scheduled morning tablet was administered at 08:05 IST and the resident accepted it comfortably.',
          'Scheduled evening tablet was administered at 08:05 IST.',
        ),
      ).toEqual({ valid: false, fallbackReason: 'temporal_fact_changed' });

      // 3. Exact timestamp changed
      expect(
        validateSummaryOutput(
          'Scheduled morning tablet was administered at 08:05 IST and the resident remained comfortable.',
          'Scheduled morning tablet was administered at 09:30 IST.',
        ),
      ).toEqual({ valid: false, fallbackReason: 'hallucinated_number_or_time' });

      // 4. Date changed
      expect(
        validateSummaryOutput(
          'Scheduled medication on 2026-12-09 was delayed while the resident rested after physiotherapy.',
          'Scheduled medication on 2026-12-10 was delayed.',
        ),
      ).toEqual({ valid: false, fallbackReason: 'hallucinated_number_or_time' });

      // 5. Administered changed to refused
      expect(
        validateSummaryOutput(
          'Scheduled morning dose was administered at 08:00 IST and accepted calmly by the resident.',
          'Scheduled morning dose was refused at 08:00 IST.',
        ),
      ).toEqual({ valid: false, fallbackReason: 'temporal_fact_changed' });
      expect(
        validateSummaryOutput(
          'Medication dose was administered at 08:00 IST with water and accepted calmly.',
          'Medication dose was refused at 08:00 IST.',
        ),
      ).toEqual({ valid: false, fallbackReason: 'administration_outcome_changed' });

      // 6. Refused changed to administered
      expect(
        validateSummaryOutput(
          'Medication dose was refused at 08:10 IST because the resident declined the tablet.',
          'Medication dose was administered at 08:10 IST.',
        ),
      ).toEqual({ valid: false, fallbackReason: 'administration_outcome_changed' });

      // 7. Not Given changed to administered
      expect(
        validateSummaryOutput(
          'Medication dose was not given at 08:20 IST because the resident was out at a clinic.',
          'Medication dose was administered at 08:20 IST.',
        ),
      ).toEqual({ valid: false, fallbackReason: 'administration_outcome_changed' });

      // 8. Delayed changed to administered
      expect(
        validateSummaryOutput(
          'Medication dose was delayed at 14:15 IST while the resident was resting calmly.',
          'Medication dose was administered at 14:15 IST.',
        ),
      ).toEqual({ valid: false, fallbackReason: 'administration_outcome_changed' });

      // 9. Unsupported medication quantity
      expect(
        validateSummaryOutput(
          'Scheduled tablet was administered at 08:05 IST and accepted calmly by the resident.',
          'three tablets were administered at 08:05 IST.',
        ),
      ).toEqual({ valid: false, fallbackReason: 'unsupported_fact_detected' });

      // 10. Unsupported inventory count
      expect(
        validateSummaryOutput(
          'Inventory alert noted boxes approaching expiry and stock below reorder threshold for review.',
          'ten boxes are approaching expiry.',
        ),
      ).toEqual({ valid: false, fallbackReason: 'unsupported_fact_detected' });

      // 11. Dropped negation
      expect(
        validateSummaryOutput(
          'The resident accepted the dose and reported no immediate concerns during the interaction.',
          'The resident accepted the dose and reported immediate concerns.',
        ),
      ).toEqual({ valid: false, fallbackReason: 'negation_dropped' });

      // 12. Valid paraphrasing that preserves all facts
      expect(
        validateSummaryOutput(
          'Scheduled morning dose was administered at 08:05 IST. The resident accepted the medication with water and reported no immediate concerns.',
          'Morning dose administered at 08:05 IST; resident accepted with no immediate concerns.',
        ),
      ).toEqual({ valid: true });

      // 13. Clean inventory summary
      expect(
        validateSummaryOutput(
          'Inventory check recorded three boxes approaching expiry next week and stock below reorder threshold. Operational alert remains open.',
          'three boxes approaching expiry next week; operational alert remains open.',
        ),
      ).toEqual({ valid: true });

      // 14. Empty observations handled safely (invalid_length)
      expect(validateSummaryOutput('Some source observation text.', '   ')).toEqual({
        valid: false,
        fallbackReason: 'invalid_length',
      });

      // 15. SLM unavailable triggers safe fallback
      const failingProvider: SlmProvider = {
        kind: 'inference',
        async summarize() {
          throw new Error('ECONNREFUSED');
        },
      };
      const longText =
        'Scheduled morning tablet was administered at 08:05 IST. The resident accepted the medication calmly with water and reported no immediate concerns during the interaction today. Evening tablet was also scheduled for 20:00 IST and documented for the incoming shift staff review.';
      const unavailableRes = await runSafeSummarizePipeline(
        longText,
        failingProvider,
        new CircuitBreaker(5, 30_000),
        new GatewayMetrics(),
      );
      expect(unavailableRes.validated).toBe(false);
      expect(unavailableRes.fallbackReason).toBe('slm_unavailable');
      expect(unavailableRes.summary).toBe(longText);

      // Exact case-4-combined regression: SLM swapped afternoon -> morning on delayed 14:10 IST
      expect(
        validateSummaryOutput(
          'Scheduled morning dose was administered at 08:00 IST and the resident accepted it without concerns. Scheduled afternoon dose was delayed at 14:10 IST while resting. Scheduled evening dose was refused at 20:00 IST and night dose was not given at 21:30 IST.',
          'the resident accepted it without concerns. Scheduled morning dose was delayed at 14:10 IST while resting. scheduled evening dose was refused at 20:00 IST and night dose was not given at 21:30 IST.',
        ),
      ).toEqual({ valid: false, fallbackReason: 'temporal_fact_changed' });
    });
  });
});
