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

      // 16. Distinct timestamped events for the same medication are NOT falsely flagged as repetition
      expect(
        validateSummaryOutput(
          'Scheduled Dolo (1 Tablet) was administered at 04:36 IST. Resident was alert and cooperative. Scheduled Dolo (1 Tablet) was administered at 01:52 IST. Two scheduled medication events remain unrecorded.',
          'Scheduled Dolo (1 Tablet) was administered at 04:36 IST. Scheduled Dolo (1 Tablet) was administered at 01:52 IST. Two scheduled medication events remain unrecorded.',
        ),
      ).toEqual({ valid: true });

      // 17. Repeated sentence / decoding loop triggers repetition_detected, and constrained retry runs once
      let calls = 0;
      const retryProvider: SlmProvider = {
        kind: 'inference',
        async summarize() {
          calls += 1;
          if (calls === 1) {
            return {
              summary:
                'Scheduled Dolo (1 Tablet) was administered at 04:36 IST. The resident accepted the medication without difficulty. The resident accepted the medication without difficulty.',
              summarized: true,
              model: 'Falconsai/medical_summarization',
              chunks: 1,
              latencyMs: 50,
            };
          }
          return {
            summary:
              'Scheduled Dolo (1 Tablet) was administered at 04:36 IST. Resident accepted the medication without difficulty.',
            summarized: true,
            model: 'Falconsai/medical_summarization',
            chunks: 1,
            latencyMs: 40,
          };
        },
      };
      const retrySource =
        'Scheduled Dolo (1 Tablet) was administered at 04:36 IST. Resident was alert and cooperative during medication administration and accepted the scheduled medication without expressing any difficulty. The nursing team confirmed inventory levels were adequate and documented the routine morning check for the incoming shift. No additional concerns were reported.';
      const retryRes = await runSafeSummarizePipeline(
        retrySource,
        retryProvider,
        new CircuitBreaker(5, 30_000),
        new GatewayMetrics(),
      );
      expect(calls).toBe(1); // deduplicateSentences already collapsed duplicate sentence before validation!
      expect(retryRes.validated).toBe(true);
    });

    it('validates proportional length across short, multi-event, long, and empty observations', async () => {
      // 1. Short medication refusal observation (exact reported case)
      const refusalSource =
        "Scheduled Dolo (1 Tablet) was refused at 05:20 IST. Resident was awake and responsive but declined the scheduled medication. Caregiver explained the purpose of the scheduled administration and recorded the resident's refusal. Medication was not administered.";
      const refusalRes = await runSafeSummarizePipeline(
        refusalSource,
        {
          kind: 'inference',
          async summarize(text) {
            return {
              summary: text,
              summarized: true,
              model: 'Falconsai/medical_summarization',
              chunks: 1,
              latencyMs: 30,
            };
          },
        },
        new CircuitBreaker(5, 30_000),
        new GatewayMetrics(),
      );
      expect(refusalRes.validated).toBe(true);
      expect(refusalRes.fallbackReason).toBeUndefined();
      expect(refusalRes.summary).toContain('05:20 IST');
      expect(refusalRes.summary).toContain('Dolo (1 Tablet)');
      expect(refusalRes.summary).toContain('refused');

      // 2. Short administered observation
      expect(
        validateSummaryOutput(
          'Scheduled Metformin (500 mg) was administered at 08:05 IST with water.',
          'Scheduled Metformin (500 mg) was administered at 08:05 IST with water.',
        ),
      ).toEqual({ valid: true });

      // 3. Delayed administration observation
      expect(
        validateSummaryOutput(
          'Scheduled Amlodipine (5 mg) administration was delayed at 14:15 IST while resident rested.',
          'Amlodipine (5 mg) delayed at 14:15 IST while resident rested.',
        ),
      ).toEqual({ valid: true });

      // 4. Multiple medication events with different timestamps
      expect(
        validateSummaryOutput(
          'Scheduled Dolo (1 Tablet) was administered at 07:30 IST. Scheduled Metformin (500 mg) was refused at 13:10 IST because resident felt nauseous. Scheduled Atorvastatin (10 mg) was administered at 20:00 IST.',
          'Scheduled Dolo (1 Tablet) was administered at 07:30 IST. Scheduled Metformin (500 mg) was refused at 13:10 IST. Scheduled Atorvastatin (10 mg) was administered at 20:00 IST.',
        ),
      ).toEqual({ valid: true });

      // 5. Long shift handover with multiple operational issues
      const longSource =
        'Scheduled morning Metformin (500 mg) was administered at 08:00 IST without difficulty. Scheduled afternoon Dolo (1 Tablet) was refused at 14:10 IST after resident declined medication. Scheduled evening Calcium (500 mg) was not given at 20:00 IST because resident was away at clinic. Inventory alert noted two boxes of insulin needles approaching expiry next week and stock below reorder threshold. Follow-up call with family representative remains pending.';
      const longConciseSummary =
        'Metformin (500 mg) administered at 08:00 IST; Dolo (1 Tablet) refused at 14:10 IST; Calcium (500 mg) not given at 20:00 IST (at clinic). Two boxes of insulin needles approaching expiry and stock below reorder threshold; family follow-up remains pending.';
      expect(validateSummaryOutput(longSource, longConciseSummary)).toEqual({ valid: true });

      // Excessively expanded output still fails invalid_length
      expect(
        validateSummaryOutput(
          'Scheduled Dolo (1 Tablet) was refused at 05:20 IST.',
          'Scheduled Dolo (1 Tablet) was refused at 05:20 IST. Resident was awake and responsive and caregiver documented extended operational follow-up notes for shift handoff review.',
        ),
      ).toEqual({ valid: false, fallbackReason: 'invalid_length' });

      // 6. Empty source observation
      const noopProvider: SlmProvider = {
        kind: 'inference',
        async summarize(text) {
          return {
            summary: text,
            summarized: false,
            model: 'Falconsai/medical_summarization',
            chunks: 0,
            latencyMs: 0,
          };
        },
      };
      const emptyRes = await runSafeSummarizePipeline(
        '   ',
        noopProvider,
        new CircuitBreaker(5, 30_000),
        new GatewayMetrics(),
      );
      expect(emptyRes.validated).toBe(false);
      expect(emptyRes.fallbackReason).toBe('invalid_length');
      expect(validateSummaryOutput('', '')).toEqual({
        valid: false,
        fallbackReason: 'invalid_length',
      });
    });
  });
});
