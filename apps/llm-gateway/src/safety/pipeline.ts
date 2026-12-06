import { SLM_SAFETY_BOUNDARIES } from '@caredose/shared';
import type { SlmProvider } from '../providers/slm-provider';
import { CircuitBreaker, GatewayMetrics } from '../resilience';
import { countWords, isMostlyNonLatin, sha256Hex } from './language';
import { redactIdentifiers, restoreIdentifiers } from './redaction';
import { validateSummaryOutput } from './validators';

export interface SafeSummarizeResponse {
  summary: string;
  validated: boolean;
  fallbackReason?: string;
  model: string;
  sourceHash: string;
  generatedAt: string;
  latencyMs: number;
}

export async function runSafeSummarizePipeline(
  rawText: string,
  provider: SlmProvider,
  breaker: CircuitBreaker,
  metrics: GatewayMetrics,
  options?: { maxNewTokens?: number; minNewTokens?: number },
): Promise<SafeSummarizeResponse> {
  const started = Date.now();
  const sourceHash = sha256Hex(rawText);
  const generatedAt = new Date().toISOString();
  const trimmed = rawText.trim();

  const finish = (
    summary: string,
    validated: boolean,
    fallbackReason?: string,
    model: string = SLM_SAFETY_BOUNDARIES.modelId,
  ): SafeSummarizeResponse => {
    const latencyMs = Date.now() - started;
    metrics.record(latencyMs, !validated);
    return {
      summary,
      validated,
      ...(fallbackReason ? { fallbackReason } : {}),
      model,
      sourceHash,
      generatedAt,
      latencyMs,
    };
  };

  if (isMostlyNonLatin(trimmed)) {
    return finish(trimmed, false, 'unsupported_language');
  }

  if (countWords(trimmed) < SLM_SAFETY_BOUNDARIES.minWordsForSummarization) {
    return finish(trimmed, true, undefined);
  }

  if (!breaker.canExecute()) {
    return finish(trimmed, false, 'circuit_open');
  }

  const { redacted, map } = redactIdentifiers(trimmed);

  try {
    const result = await provider.summarize(redacted, options);
    breaker.recordSuccess();

    const restoredSummary = restoreIdentifiers(result.summary, map);
    const validation = validateSummaryOutput(trimmed, restoredSummary);
    if (!validation.valid) {
      return finish(trimmed, false, validation.fallbackReason, result.model);
    }

    return finish(restoredSummary, true, undefined, result.model);
  } catch {
    breaker.recordFailure();
    return finish(trimmed, false, 'slm_unavailable');
  }
}
