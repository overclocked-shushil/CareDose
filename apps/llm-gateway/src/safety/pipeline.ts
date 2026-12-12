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

function deduplicateSentences(text: string): string {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of sentences) {
    const key = s.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(s);
    }
  }
  return out.join(' ');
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

  if (!trimmed) {
    return finish(trimmed, false, 'invalid_length');
  }

  if (isMostlyNonLatin(trimmed)) {
    return finish(trimmed, false, 'unsupported_language');
  }

  if (countWords(trimmed) < SLM_SAFETY_BOUNDARIES.minWordsForSummarization) {
    return finish(trimmed, true, undefined);
  }

  if (!breaker.canExecute()) {
    return finish(trimmed, false, 'circuit_open');
  }

const STRUCTURED_MAR_SENTENCE_PATTERN =
  /^scheduled\s+.+?\s+(?:was administered|was refused|administration was delayed|was not given|was missed)\s+at\s+\d{1,2}:\d{2}\s+ist\.?$/i;

  const { redacted, map } = redactIdentifiers(deduplicateSentences(trimmed));
  const allRedactedSentences = redacted
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const marEventSentences = allRedactedSentences.filter((s) =>
    STRUCTURED_MAR_SENTENCE_PATTERN.test(s),
  );
  const narrativeOnly = allRedactedSentences
    .filter((s) => !STRUCTURED_MAR_SENTENCE_PATTERN.test(s))
    .join(' ');

  const segments =
    narrativeOnly.length === 0
      ? []
      : countWords(narrativeOnly) > 65
        ? splitIntoFactualSegments(narrativeOnly, 60)
        : [narrativeOnly];

  const summarizeSegments = async (segOptions?: {
    maxNewTokens?: number;
    minNewTokens?: number;
  }): Promise<{ summary: string; modelId: string }> => {
    const segmentSummaries: string[] = [...marEventSentences];
    let modelId: string = SLM_SAFETY_BOUNDARIES.modelId;

    for (const seg of segments) {
      if (countWords(seg) < SLM_SAFETY_BOUNDARIES.minWordsForSummarization) {
        segmentSummaries.push(seg);
        continue;
      }
      const result = await provider.summarize(seg, segOptions);
      modelId = result.model;
      segmentSummaries.push(result.summary.trim());
    }

    const joined = deduplicateSentences(segmentSummaries.join(' '));
    return { summary: restoreIdentifiers(joined, map), modelId };
  };

  try {
    let { summary: restoredSummary, modelId } = await summarizeSegments(options);
    breaker.recordSuccess();

    let validation = validateSummaryOutput(trimmed, restoredSummary);
    if (!validation.valid && validation.fallbackReason === 'repetition_detected') {
      // One constrained retry with tighter token budget to avoid decoding repetition
      const retryOptions = {
        ...options,
        maxNewTokens: Math.max(48, Math.floor((options?.maxNewTokens ?? 100) * 0.7)),
      };
      const retryRes = await summarizeSegments(retryOptions);
      restoredSummary = retryRes.summary;
      modelId = retryRes.modelId;
      validation = validateSummaryOutput(trimmed, restoredSummary);
    }

    if (!validation.valid) {
      return finish(trimmed, false, validation.fallbackReason, modelId);
    }

    return finish(restoredSummary, true, undefined, modelId);
  } catch {
    breaker.recordFailure();
    return finish(trimmed, false, 'slm_unavailable');
  }
}
