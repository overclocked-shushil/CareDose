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

function splitIntoFactualSegments(text: string, maxWords = 60): string[] {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length <= 1) {
    return [text];
  }

  const segments: string[] = [];
  let current: string[] = [];
  let currentWords = 0;

  for (const sentence of sentences) {
    const words = countWords(sentence);
    if (current.length > 0 && currentWords + words > maxWords) {
      segments.push(current.join(' '));
      current = [sentence];
      currentWords = words;
    } else {
      current.push(sentence);
      currentWords += words;
    }
  }
  if (current.length > 0) {
    segments.push(current.join(' '));
  }
  return segments;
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
  const segments =
    countWords(redacted) > 65 ? splitIntoFactualSegments(redacted, 60) : [redacted];

  try {
    const segmentSummaries: string[] = [];
    let modelId: string = SLM_SAFETY_BOUNDARIES.modelId;

    for (const seg of segments) {
      if (countWords(seg) < SLM_SAFETY_BOUNDARIES.minWordsForSummarization) {
        segmentSummaries.push(seg);
        continue;
      }
      const result = await provider.summarize(seg, options);
      modelId = result.model;
      segmentSummaries.push(result.summary.trim());
    }

    breaker.recordSuccess();

    const restoredSummary = restoreIdentifiers(segmentSummaries.join(' '), map);
    const validation = validateSummaryOutput(trimmed, restoredSummary);
    if (!validation.valid) {
      return finish(trimmed, false, validation.fallbackReason, modelId);
    }

    return finish(restoredSummary, true, undefined, modelId);
  } catch {
    breaker.recordFailure();
    return finish(trimmed, false, 'slm_unavailable');
  }
}
