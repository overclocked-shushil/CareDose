import { SLM_SAFETY_BOUNDARIES } from '@caredose/shared';

export type SlmProviderKind = 'inference' | 'hf_space' | 'stub';

export interface SlmSummarizeOptions {
  maxNewTokens?: number;
  minNewTokens?: number;
  timeoutMs?: number;
}

export interface SlmProviderResult {
  summary: string;
  summarized: boolean;
  model: string;
  chunks: number;
  latencyMs: number;
}

export interface SlmProvider {
  readonly kind: SlmProviderKind;
  summarize(text: string, options?: SlmSummarizeOptions): Promise<SlmProviderResult>;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function withOneRetry<T>(fn: () => Promise<T>, backoffMs = 200): Promise<T> {
  try {
    return await fn();
  } catch {
    await new Promise((resolve) => setTimeout(resolve, backoffMs));
    return await fn();
  }
}

export class InferenceSlmProvider implements SlmProvider {
  readonly kind = 'inference' as const;

  constructor(
    private readonly baseUrl: string,
    private readonly defaultTimeoutMs = 15_000,
    private readonly retryBackoffMs = 200,
  ) {}

  async summarize(text: string, options?: SlmSummarizeOptions): Promise<SlmProviderResult> {
    const timeoutMs = options?.timeoutMs ?? this.defaultTimeoutMs;
    return withOneRetry(async () => {
      const res = await fetchWithTimeout(
        `${this.baseUrl.replace(/\/$/, '')}/summarize`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            text,
            max_new_tokens: options?.maxNewTokens ?? 100,
            min_new_tokens: options?.minNewTokens ?? 15,
          }),
        },
        timeoutMs,
      );
      if (!res.ok) {
        throw new Error(`SLM inference HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        summary: string;
        summarized: boolean;
        model?: string;
        chunks?: number;
        latency_ms?: number;
      };
      return {
        summary: data.summary,
        summarized: data.summarized,
        model: data.model ?? SLM_SAFETY_BOUNDARIES.modelId,
        chunks: data.chunks ?? 1,
        latencyMs: data.latency_ms ?? 0,
      };
    }, this.retryBackoffMs);
  }
}

export class HfSpaceSlmProvider implements SlmProvider {
  readonly kind = 'hf_space' as const;

  constructor(
    private readonly spaceUrl: string,
    private readonly nodeEnv: string = process.env.NODE_ENV ?? 'development',
    private readonly defaultTimeoutMs = 20_000,
  ) {
    if (this.nodeEnv === 'production') {
      throw new Error(
        'SLM_PROVIDER=hf_space is for demos only and is refused when NODE_ENV=production.',
      );
    }
  }

  async summarize(text: string, options?: SlmSummarizeOptions): Promise<SlmProviderResult> {
    if (this.nodeEnv === 'production') {
      throw new Error(
        'SLM_PROVIDER=hf_space is for demos only and is refused when NODE_ENV=production.',
      );
    }
    const timeoutMs = options?.timeoutMs ?? this.defaultTimeoutMs;
    const started = Date.now();
    return withOneRetry(async () => {
      const res = await fetchWithTimeout(
        `${this.spaceUrl.replace(/\/$/, '')}/summarize`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            data: [text, options?.maxNewTokens ?? 100, options?.minNewTokens ?? 15],
          }),
        },
        timeoutMs,
      );
      if (!res.ok) {
        throw new Error(`HF Space HTTP ${res.status}`);
      }
      const payload = (await res.json()) as { data?: unknown[]; summary?: string };
      const summary =
        typeof payload.summary === 'string'
          ? payload.summary
          : Array.isArray(payload.data) && typeof payload.data[0] === 'string'
            ? payload.data[0]
            : text;
      return {
        summary,
        summarized: summary !== text,
        model: SLM_SAFETY_BOUNDARIES.modelId,
        chunks: 1,
        latencyMs: Date.now() - started,
      };
    });
  }
}

export class StubSlmProvider implements SlmProvider {
  readonly kind = 'stub' as const;

  private collectFourGrams(text: string): Set<string> {
    const words = text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter(Boolean);
    const grams = new Set<string>();
    for (let i = 0; i <= words.length - 4; i += 1) {
      grams.add(words.slice(i, i + 4).join(' '));
    }
    return grams;
  }

  private wouldRepeatFourGram(selected: string[], candidate: string): boolean {
    const existing = this.collectFourGrams(selected.join(' '));
    for (const gram of this.collectFourGrams(candidate)) {
      if (existing.has(gram)) return true;
    }
    return false;
  }

  async summarize(text: string): Promise<SlmProviderResult> {
    const trimmed = text.trim();
    const sentences = trimmed
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const negationRegex = /\b(no|not|never|denied|refused|unable|without)\b/i;

    let summary = trimmed;
    if (sentences.length >= 2) {
      const targetCount = Math.max(1, Math.ceil(sentences.length / 2));
      const nonScheduledFirst = sentences.find((s) => !/^Scheduled\b/i.test(s)) ?? sentences[0];
      const negSentence = sentences.find((s) => negationRegex.test(s) && s !== nonScheduledFirst);

      const selected: string[] = [nonScheduledFirst];
      if (negSentence && selected.length < targetCount && !this.wouldRepeatFourGram(selected, negSentence)) {
        selected.push(negSentence);
      }
      for (const s of sentences) {
        if (selected.length >= targetCount) break;
        if (selected.includes(s)) continue;
        if (!this.wouldRepeatFourGram(selected, s)) {
          selected.push(s);
        }
      }
      if (negationRegex.test(trimmed) && !selected.some((s) => negationRegex.test(s)) && negSentence) {
        selected.splice(0, selected.length, negSentence);
      }
      summary = selected.join(' ');
    }
    if (summary.length >= trimmed.length) {
      const words = trimmed.split(/\s+/);
      const cut = Math.max(5, Math.floor(words.length * 0.6));
      const head = words.slice(0, cut);
      if (negationRegex.test(trimmed) && !head.some((w) => negationRegex.test(w))) {
        const negWord = words.slice(cut).find((w) => negationRegex.test(w));
        if (negWord) head.push(negWord);
      }
      summary = head.join(' ');
    }

    return {
      summary,
      summarized: summary.length < trimmed.length,
      model: SLM_SAFETY_BOUNDARIES.modelId,
      chunks: 1,
      latencyMs: 4,
    };
  }
}

export function createSlmProviderFromEnv(env: NodeJS.ProcessEnv = process.env): SlmProvider {
  const defaultKind: SlmProviderKind = env.NODE_ENV === 'test' ? 'stub' : 'inference';
  const kind = (env.SLM_PROVIDER as SlmProviderKind | undefined) ?? defaultKind;

  if (kind === 'hf_space') {
    const spaceUrl = env.SLM_HF_SPACE_URL ?? '';
    if (!spaceUrl) {
      throw new Error('SLM_HF_SPACE_URL is required when SLM_PROVIDER=hf_space');
    }
    return new HfSpaceSlmProvider(spaceUrl, env.NODE_ENV);
  }

  if (kind === 'inference') {
    const inferenceUrl = env.SLM_INFERENCE_URL ?? 'http://127.0.0.1:8081';
    return new InferenceSlmProvider(inferenceUrl);
  }

  return new StubSlmProvider();
}
