/**
 * CareDose LLM Gateway — Phase 1 Scaffold
 *
 * SAFETY CONSTRAINT: This service must NEVER:
 * - Prescribe medications
 * - Diagnose medical conditions
 * - Recommend medication doses
 * - Make autonomous clinical decisions
 *
 * In Phase 2+, this gateway will:
 * - Proxy requests to an approved LLM provider
 * - Enforce input/output safety filters via Zod schemas
 * - Log all LLM interactions for audit
 * - Strip any clinical-decision language from responses
 */

import express from 'express';
import { z } from 'zod';
import { PRODUCT_SAFETY_BOUNDARIES } from '@caredose/shared';

const app: express.Express = express();
app.use(express.json());

// Safety boundary response
const SAFETY_STUB_RESPONSE = {
  model: 'stub-v1',
  phase: 'Phase 1 — no real LLM provider connected',
  safetyBoundary: PRODUCT_SAFETY_BOUNDARIES.nonClinicalScope,
  note: 'This gateway does not make clinical decisions, prescribe medications, or diagnose conditions.',
} as const;

const LlmRequestSchema = z.object({
  prompt: z.string().max(2000),
  context: z.string().max(1000).optional(),
});

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'caredose-llm-gateway',
    ...SAFETY_STUB_RESPONSE,
  });
});

app.post('/v1/generate', (req, res) => {
  const parsed = LlmRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() });
    return;
  }

  // Phase 1: return stub only — no real LLM calls
  res.json({
    response:
      'CareDose LLM Gateway is in Phase 1 stub mode. No LLM provider is connected. This service will never prescribe medications or make clinical decisions.',
    ...SAFETY_STUB_RESPONSE,
  });
});

const port = Number(process.env.LLM_GATEWAY_PORT ?? 3002);
app.listen(port, () => {
  console.log(`[CareDose LLM Gateway] Running on http://localhost:${port}`);
  console.log('[CareDose LLM Gateway] Phase 1 stub — no real LLM provider.');
  console.log(
    '[CareDose LLM Gateway] Safety boundary enforced:',
    PRODUCT_SAFETY_BOUNDARIES.nonClinicalScope,
  );
});

export { app };
