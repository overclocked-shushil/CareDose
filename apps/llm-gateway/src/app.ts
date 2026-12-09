import { timingSafeEqual } from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { PRODUCT_SAFETY_BOUNDARIES, SLM_SAFETY_BOUNDARIES } from '@caredose/shared';
import { createSlmProviderFromEnv, type SlmProvider } from './providers/slm-provider';
import { CircuitBreaker, GatewayMetrics, OrgRateLimiter } from './resilience';
import { runSafeSummarizePipeline } from './safety/pipeline';

const SAFETY_STUB_RESPONSE = {
  model: 'stub-v1',
  phase: 'Phase 1 — isolated gateway boundary',
  safetyBoundary: PRODUCT_SAFETY_BOUNDARIES.nonClinicalScope,
  note: 'This gateway does not make clinical decisions, prescribe medications, or diagnose conditions.',
} as const;

const LlmRequestSchema = z.object({
  prompt: z.string().max(2000),
  context: z.string().max(1000).optional(),
});

const SummarizeRequestSchema = z.object({
  organizationId: z.string().min(1).max(128),
  text: z.string().min(1).max(SLM_SAFETY_BOUNDARIES.maxInputChars),
  maxNewTokens: z.number().int().min(40).max(200).optional(),
  minNewTokens: z.number().int().min(5).max(100).optional(),
});

const HandoverRequestSchema = z.object({
  organizationId: z.string().min(1).max(128),
  entries: z
    .array(
      z.object({
        residentId: z.string().min(1).max(128),
        observationText: z.string().max(SLM_SAFETY_BOUNDARIES.maxInputChars),
      }),
    )
    .min(1)
    .max(100),
});

export interface GatewayAppDeps {
  provider?: SlmProvider;
  serviceToken?: string;
  breaker?: CircuitBreaker;
  rateLimiter?: OrgRateLimiter;
  metrics?: GatewayMetrics;
}

function constantTimeTokenEquals(expected: string, provided: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

export function createGatewayApp(deps: GatewayAppDeps = {}): {
  app: express.Express;
  breaker: CircuitBreaker;
  metrics: GatewayMetrics;
} {
  const provider = deps.provider ?? createSlmProviderFromEnv();
  const serviceToken =
    deps.serviceToken ?? process.env.LLM_GATEWAY_SERVICE_TOKEN ?? 'dev-gateway-token';
  const breaker = deps.breaker ?? new CircuitBreaker(5, 30_000);
  const rateLimiter = deps.rateLimiter ?? new OrgRateLimiter(60, 60_000);
  const metrics = deps.metrics ?? new GatewayMetrics();

  const app: express.Express = express();
  app.use(express.json({ limit: '256kb' }));

  const requireServiceAuth = (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.header('authorization') ?? '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const headerToken = req.header('x-service-token') ?? '';
    const provided = bearer || headerToken;

    if (!provided || !constantTimeTokenEquals(serviceToken, provided)) {
      res.status(401).json({ error: 'Unauthorized service token' });
      return;
    }
    next();
  };

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'caredose-llm-gateway',
      provider: provider.kind,
      slmModel: SLM_SAFETY_BOUNDARIES.modelId,
      ...metrics.snapshot(breaker.getState()),
      ...SAFETY_STUB_RESPONSE,
    });
  });

  app.get('/ready', async (_req, res) => {
    if (provider.kind !== 'inference') {
      res.json({ ready: true, provider: provider.kind });
      return;
    }
    const slmUrl = (process.env.SLM_INFERENCE_URL ?? 'http://127.0.0.1:8081').replace(/\/$/, '');
    try {
      const slmRes = await fetch(`${slmUrl}/health`, { signal: AbortSignal.timeout(2500) });
      const data = (await slmRes.json()) as { loaded?: boolean; status?: string };
      const ready = slmRes.ok && Boolean(data.loaded);
      res.status(ready ? 200 : 503).json({
        ready,
        provider: provider.kind,
        slmStatus: data.status ?? 'unknown',
      });
    } catch {
      res.status(503).json({ ready: false, provider: provider.kind, slmStatus: 'unreachable' });
    }
  });

  app.post('/v1/generate', (req, res) => {
    const parsed = LlmRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() });
      return;
    }

    res.json({
      response:
        'CareDose LLM Gateway is in Phase 1 stub mode. No LLM provider is connected. This service will never prescribe medications or make clinical decisions.',
      ...SAFETY_STUB_RESPONSE,
    });
  });

  app.post('/v1/summarize', requireServiceAuth, async (req, res) => {
    const parsed = SummarizeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() });
      return;
    }

    const { organizationId, text, maxNewTokens, minNewTokens } = parsed.data;
    if (!rateLimiter.allow(organizationId)) {
      res.status(429).json({ error: 'Rate limit exceeded for organization' });
      return;
    }

    const result = await runSafeSummarizePipeline(text, provider, breaker, metrics, {
      maxNewTokens,
      minNewTokens,
    });

    res.json(result);
  });

  app.post('/v1/handover', requireServiceAuth, async (req, res) => {
    const parsed = HandoverRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() });
      return;
    }

    const { organizationId, entries } = parsed.data;
    if (!rateLimiter.allow(organizationId)) {
      res.status(429).json({ error: 'Rate limit exceeded for organization' });
      return;
    }

    const processed = await Promise.all(
      entries.map(async (entry) => {
        if (!entry.observationText.trim()) {
          return {
            residentId: entry.residentId,
            summary: '',
            validated: true,
            model: SLM_SAFETY_BOUNDARIES.modelId,
            sourceHash: '',
            generatedAt: new Date().toISOString(),
            latencyMs: 0,
          };
        }
        const result = await runSafeSummarizePipeline(
          entry.observationText,
          provider,
          breaker,
          metrics,
        );
        return {
          residentId: entry.residentId,
          ...result,
        };
      }),
    );

    res.json({
      organizationId,
      circuitState: breaker.getState(),
      entries: processed,
    });
  });

  return { app, breaker, metrics };
}
