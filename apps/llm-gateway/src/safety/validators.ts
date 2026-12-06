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

export function validateLength(source: string, summary: string): boolean {
  const trimmedSummary = summary.trim();
  const trimmedSource = source.trim();
  if (!trimmedSummary) {
    return false;
  }
  return trimmedSummary.length < trimmedSource.length;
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

export function validateNoRepetition(summary: string): boolean {
  const words = summary
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (words.length < 8) {
    return true;
  }

  const seen = new Set<string>();
  for (let i = 0; i <= words.length - 4; i += 1) {
    const gram = `${words[i]} ${words[i + 1]} ${words[i + 2]} ${words[i + 3]}`;
    if (seen.has(gram)) {
      return false;
    }
    seen.add(gram);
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
  if (!validateNegationPreserved(source, summary)) {
    return { valid: false, fallbackReason: 'negation_dropped' };
  }
  if (!validateNoBannedAdvice(source, summary)) {
    return { valid: false, fallbackReason: 'banned_advice_detected' };
  }
  if (!validateNoRepetition(summary)) {
    return { valid: false, fallbackReason: 'repetition_detected' };
  }
  return { valid: true };
}
