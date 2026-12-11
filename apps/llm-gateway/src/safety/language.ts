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
  // Match Devanagari, Kannada, Tamil, Telugu, and Malayalam script characters
  const nonLatinMatches =
    text.match(
      /[\p{Script=Devanagari}\p{Script=Kannada}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Malayalam}]/gu,
    ) ?? [];
  if (nonLatinMatches.length === 0) {
    return false;
  }
  return nonLatinMatches.length >= latinMatches.length;
}
