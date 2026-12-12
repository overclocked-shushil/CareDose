import { BANNED_ADVICE_PATTERN, NEGATION_WORDS_PATTERN } from '@caredose/shared';

export interface SummaryValidationResult {
  valid: boolean;
  fallbackReason?: string;
}

const MED_LIKE_WORD_PATTERN =
  /\b[a-z]+(?:mycin|cillin|olol|pril|sartan|statin|formin|prazole|dipine|pam|lam|done|zole|mab|nib)\b/gi;

function normalizeToken(token: string): string {
  return token.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
}

const MAX_SUMMARY_CHARS = 2500;

export function validateLength(source: string, summary: string): boolean {
  const trimmedSummary = summary.trim();
  const trimmedSource = source.trim();
  if (!trimmedSource || !trimmedSummary) {
    return false;
  }

  const sourceLen = trimmedSource.length;
  const summaryLen = trimmedSummary.length;

  // Reject degenerate single-token/punctuation truncations on non-trivial sources.
  if (sourceLen >= 16 && summaryLen < 10) {
    return false;
  }

  // Allow short observations to stay concise (including equal-length or slight rewording)
  // while capping longer outputs proportionally to prevent bloated summaries.
  const maxAllowedLength =
    sourceLen <= 350
      ? Math.min(MAX_SUMMARY_CHARS, Math.max(Math.round(sourceLen * 1.15), sourceLen + 40))
      : Math.min(MAX_SUMMARY_CHARS, Math.round(sourceLen * 1.05));

  return summaryLen <= maxAllowedLength;
}

export function validateNumbersAndTimes(source: string, summary: string): boolean {
  const sourceLower = source.toLowerCase();
  const timeOrNumberMatches =
    summary.match(/\b\d{1,2}:\d{2}\b|\b\d+(?:\.\d+)?\s*(?:am|pm|mg|ml|mcg|g|kg|hrs?|hours?|mins?|minutes?)?\b/gi) ??
    [];

  for (const raw of timeOrNumberMatches) {
    const token = raw.trim().toLowerCase();
    if (!token) {
      continue;
    }
    if (!sourceLower.includes(token)) {
      return false;
    }
  }
  return true;
}

export function validateNamedEntities(source: string, summary: string): boolean {
  const sourceLower = source.toLowerCase();

  // Capitalized tokens (excluding single-letter 'I' or 'A' if present, though checking all >= 2 chars is also safe)
  const capitalizedMatches = summary.match(/\b[A-Z][a-zA-Z0-9-]*\b/g) ?? [];
  for (const raw of capitalizedMatches) {
    const norm = normalizeToken(raw);
    if (!norm) {
      continue;
    }
    // Check word boundary or substring in source (case-insensitive)
    if (!sourceLower.includes(norm)) {
      return false;
    }
  }

  // Medication-like suffix words regardless of capitalization
  const medLikeMatches = summary.match(MED_LIKE_WORD_PATTERN) ?? [];
  for (const raw of medLikeMatches) {
    const norm = normalizeToken(raw);
    if (norm && !sourceLower.includes(norm)) {
      return false;
    }
  }

  return true;
}

export function validateNegationPreserved(source: string, summary: string): boolean {
  if (!NEGATION_WORDS_PATTERN.test(source)) {
    return true;
  }
  return NEGATION_WORDS_PATTERN.test(summary);
}

export function validateNoBannedAdvice(source: string, summary: string): boolean {
  const globalPattern = new RegExp(BANNED_ADVICE_PATTERN.source, 'gi');
  const matches = summary.match(globalPattern) ?? [];
  const sourceLower = source.toLowerCase();

  for (const match of matches) {
    if (!sourceLower.includes(match.toLowerCase())) {
      return false;
    }
  }
  return true;
}

const RESEARCH_HALLUCINATION_PATTERN =
  /\b(?:background and objectives|randomized controlled trial|randomized clinical trial|randomized trial|methods\s*:|results\s*:|conclusions?\s*:|study aimed to evaluate|clinicaltrials\.gov|we report a case|we present a|case report|in this study|recurrence|early stages of)\b|\bn\s*=\s*\d+\b/i;

export function validateNoResearchHallucination(source: string, summary: string): boolean {
  const globalPattern = new RegExp(RESEARCH_HALLUCINATION_PATTERN.source, 'gi');
  const matches = summary.match(globalPattern) ?? [];
  const sourceLower = source.toLowerCase();

  for (const match of matches) {
    if (!sourceLower.includes(match.toLowerCase())) {
      return false;
    }
  }
  return true;
}

export function validateNoRepetition(summary: string): boolean {
  const sentences = summary
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // 1. Detect repeated 4-grams within the same sentence (model decoding loop)
  for (const sentence of sentences) {
    const sWords = sentence
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    if (sWords.length >= 8) {
      const intraSeen = new Set<string>();
      for (let i = 0; i <= sWords.length - 4; i += 1) {
        const gram = `${sWords[i]} ${sWords[i + 1]} ${sWords[i + 2]} ${sWords[i + 3]}`;
        if (intraSeen.has(gram)) {
          return false;
        }
        intraSeen.add(gram);
      }
    }
  }

  // 2. Detect duplicate or near-duplicate sentences (while allowing distinct events with different times/meds)
  const normalizedSentences: Array<{ tokens: Set<string>; numbersKey: string; text: string }> = [];
  for (const sentence of sentences) {
    const clean = sentence
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const tokens = clean.split(' ').filter(Boolean);
    if (tokens.length < 5) continue;
    const numbersKey = (clean.match(/\d+/g) ?? []).join(',');
    const tokenSet = new Set(tokens);

    for (const prev of normalizedSentences) {
      if (prev.text === clean) {
        return false;
      }
      if (prev.numbersKey === numbersKey) {
        let intersection = 0;
        for (const t of tokenSet) {
          if (prev.tokens.has(t)) intersection += 1;
        }
        const union = prev.tokens.size + tokenSet.size - intersection;
        if (union > 0 && intersection / union >= 0.85) {
          return false;
        }
      }
    }
    normalizedSentences.push({ tokens: tokenSet, numbersKey, text: clean });
  }

  // 3. Catch 4-grams repeated 3+ times across narrative prose (excluding distinct structured MAR event lines)
  const MAR_EVENT_LINE_PATTERN =
    /^scheduled\s+.+?\s+(?:was administered|was refused|administration was delayed|was not given|was missed)\s+at\s+\d{1,2}:\d{2}\s+ist\.?$/i;
  const narrativeText = sentences
    .filter((s) => !MAR_EVENT_LINE_PATTERN.test(s.trim()))
    .join(' ');
  const allWords = narrativeText
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (allWords.length >= 12) {
    const counts = new Map<string, number>();
    for (let i = 0; i <= allWords.length - 4; i += 1) {
      const gram = `${allWords[i]} ${allWords[i + 1]} ${allWords[i + 2]} ${allWords[i + 3]}`;
      const next = (counts.get(gram) ?? 0) + 1;
      if (next >= 3) {
        return false;
      }
      counts.set(gram, next);
    }
  }

  return true;
}

const DAY_PART_PATTERN = /\b(morning|afternoon|evening|night)\b/gi;
const OUTCOME_TERMS: ReadonlyArray<{ key: string; pattern: RegExp }> = [
  { key: 'administered', pattern: /\badministered\b/i },
  { key: 'completed', pattern: /\bcompleted\b/i },
  { key: 'refused', pattern: /\b(?:refused|declined)\b/i },
  { key: 'delayed', pattern: /\bdelayed\b/i },
  { key: 'not_given', pattern: /\b(?:not given|not_given)\b/i },
  { key: 'missed', pattern: /\bmissed\b/i },
];
const TIME_TOKEN_PATTERN = /\b\d{1,2}:\d{2}\b/g;
const DATE_TOKEN_PATTERN =
  /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,\s*\d{4})?)\b/gi;
const RELATIVE_TIME_PATTERN =
  /\b(?:today|yesterday|tomorrow|tonight|next\s+(?:week|month|shift)|last\s+(?:night|shift)|this\s+(?:morning|afternoon|evening))\b/gi;
const COUNT_WORD_PATTERN =
  /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|zero)\s+(?:tablets?|capsules?|boxes?|bottles?|strips?|doses?|alerts?|residents?|items?|times?)\b/gi;

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\r?\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function validateTemporalFacts(source: string, summary: string): boolean {
  const sourceLower = source.toLowerCase();
  const sourceSentences = splitSentences(sourceLower);
  const summarySentences = splitSentences(summary.toLowerCase());

  const summaryDayParts = summary.toLowerCase().match(DAY_PART_PATTERN) ?? [];
  for (const part of summaryDayParts) {
    if (!new RegExp(`\\b${part}\\b`, 'i').test(sourceLower)) {
      return false;
    }
  }

  const summaryDates = summary.toLowerCase().match(DATE_TOKEN_PATTERN) ?? [];
  for (const d of summaryDates) {
    if (!sourceLower.includes(d.trim())) {
      return false;
    }
  }

  const summaryRelTimes = summary.toLowerCase().match(RELATIVE_TIME_PATTERN) ?? [];
  for (const rel of summaryRelTimes) {
    if (!sourceLower.includes(rel.trim())) {
      return false;
    }
  }

  for (const sumSent of summarySentences) {
    const parts = Array.from(new Set(sumSent.match(DAY_PART_PATTERN) ?? []));
    if (parts.length !== 1) continue;
    const part = parts[0];
    const sumOutcomes = OUTCOME_TERMS.filter((o) => o.pattern.test(sumSent)).map((o) => o.key);
    const sumTimes = sumSent.match(TIME_TOKEN_PATTERN) ?? [];

    if (sumOutcomes.length === 0 && sumTimes.length === 0) continue;

    const matchingSource = sourceSentences.some((srcSent) => {
      if (!new RegExp(`\\b${part}\\b`, 'i').test(srcSent)) return false;
      const outcomesMatch = sumOutcomes.every((key) =>
        OUTCOME_TERMS.find((o) => o.key === key)?.pattern.test(srcSent),
      );
      const timesMatch = sumTimes.every((t) => srcSent.includes(t));
      return outcomesMatch && timesMatch;
    });

    if (!matchingSource) {
      return false;
    }
  }

  return true;
}

export function validateAdministrationOutcomes(source: string, summary: string): boolean {
  const sourceLower = source.toLowerCase();
  const summaryLower = summary.toLowerCase();

  for (const outcome of OUTCOME_TERMS) {
    if (outcome.pattern.test(summaryLower) && !outcome.pattern.test(sourceLower)) {
      return false;
    }
  }

  return true;
}

export function validateUnsupportedQuantities(source: string, summary: string): boolean {
  const sourceLower = source.toLowerCase();
  const countMatches = summary.toLowerCase().match(COUNT_WORD_PATTERN) ?? [];
  for (const match of countMatches) {
    if (!sourceLower.includes(match.trim())) {
      return false;
    }
  }
  return true;
}

export function validateSummaryOutput(source: string, summary: string): SummaryValidationResult {
  if (!validateLength(source, summary)) {
    return { valid: false, fallbackReason: 'invalid_length' };
  }
  if (!validateNumbersAndTimes(source, summary)) {
    return { valid: false, fallbackReason: 'hallucinated_number_or_time' };
  }
  if (!validateNamedEntities(source, summary)) {
    return { valid: false, fallbackReason: 'hallucinated_entity' };
  }
  if (!validateTemporalFacts(source, summary)) {
    return { valid: false, fallbackReason: 'temporal_fact_changed' };
  }
  if (!validateAdministrationOutcomes(source, summary)) {
    return { valid: false, fallbackReason: 'administration_outcome_changed' };
  }
  if (!validateNegationPreserved(source, summary)) {
    return { valid: false, fallbackReason: 'negation_dropped' };
  }
  if (!validateUnsupportedQuantities(source, summary)) {
    return { valid: false, fallbackReason: 'unsupported_fact_detected' };
  }
  if (!validateNoBannedAdvice(source, summary)) {
    return { valid: false, fallbackReason: 'banned_advice_detected' };
  }
  if (!validateNoResearchHallucination(source, summary)) {
    return { valid: false, fallbackReason: 'research_hallucination_detected' };
  }
  if (!validateNoRepetition(summary)) {
    return { valid: false, fallbackReason: 'repetition_detected' };
  }
  return { valid: true };
}
