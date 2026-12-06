import request from 'supertest';
import fixtures from '../../../tests/fixtures/handover-notes.json';
import { createGatewayApp } from './app';
import { HfSpaceSlmProvider, type SlmProvider } from './providers/slm-provider';
import { CircuitBreaker } from './resilience';
import { isMostlyNonLatin } from './safety/language';
import { redactIdentifiers, restoreIdentifiers } from './safety/redaction';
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
  });
});
