import { createHash } from 'node:crypto';

export function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) {
    return 0;
  }
  return trimmed.split(/\s+/).length;
}

/**
 * Returns true when the text is predominantly non-Latin script (e.g., Hindi/Devanagari
 * or Kannada), so English-only SLM summarization is skipped.
 */
export function isMostlyNonLatin(text: string): boolean {
  const latinMatches = text.match(/[A-Za-z]/g) ?? [];
  // Match letters outside Basic Latin & Latin-1 Supplement
  const nonLatinMatches = text.match(/[\u0900-\u097F\u0C80-\u0CFF\u0B80-\u0BFF\u0C00-\u0C7F\u0D00-\u0D7F]/g) ?? [];
  if (nonLatinMatches.length === 0) {
    return false;
  }
  return nonLatinMatches.length >= latinMatches.length;
}
