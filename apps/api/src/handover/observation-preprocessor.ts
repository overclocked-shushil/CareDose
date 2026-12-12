import type { MedicationEventRecord } from '@caredose/shared';
import type { ResidentShiftSource } from './handover.repository';

const PASTED_TEMPLATE_LINE_PATTERN =
  /^(?:organization|shift|handover to|operational summary|total residents(?:\s+assigned[^:]*)?|medication schedules reviewed|administration records completed|delayed administrations|refused administrations|not given|pending tasks|inventory|alerts|handover notes)\s*:/i;

const STANDALONE_HEADER_LINE_PATTERN =
  /^(?:morning|afternoon|evening|night)\s+shift\s+handover(?:\s*[–-]\s*.*)?$/i;

const INLINE_HEADER_PREFIX_PATTERN =
  /(?:morning|afternoon|evening|night)\s+shift\s+handover\s*[–-]\s*\d{1,2}\s+[a-z]+\s+\d{4}\s*/gi;

const BOILERPLATE_SENTENCE_PATTERN =
  /^(?:two delayed administrations have been documented|one resident's medication administration was refused|one scheduled administration was marked as not given|three inventory items are approaching|inventory team has been notified|two operational alerts remain unacknowledged|evening shift staff should review|all administration events have been recorded|no undocumented medication administration should be assumed|evening shift staff must review pending records)/i;

const PROHIBITED_PII_PATTERNS: ReadonlyArray<RegExp> = [
  /\bCD-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}\b/gi,
  /\b(?:PAT|FAM|NUR|ADM|SAD)-[A-Z0-9]{8}\b/gi,
  /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
  /(?:\+91[\s-]?)?\b[6-9]\d{9}\b|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
];

function stripPii(text: string): string {
  let cleaned = text;
  for (const pattern of PROHIBITED_PII_PATTERNS) {
    cleaned = cleaned.replace(pattern, '[REDACTED]');
  }
  return cleaned;
}

export function cleanObservationText(raw: string | undefined | null): string {
  if (!raw) return '';

  const lines = raw
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^>+\s*/, '')
        .replace(/^#+\s*/, '')
        .replace(/^[-*•]\s*/, '')
        .replace(INLINE_HEADER_PREFIX_PATTERN, '')
        .trim(),
    )
    .filter((line) => line.length > 0)
    .filter((line) => !PASTED_TEMPLATE_LINE_PATTERN.test(line))
    .filter((line) => !STANDALONE_HEADER_LINE_PATTERN.test(line))
    .filter((line) => !BOILERPLATE_SENTENCE_PATTERN.test(line));

  const joined = stripPii(lines.join(' ').replace(/^["']+|["']+$/g, '').replace(/\s+/g, ' ').trim());
  if (!joined) return '';

  const sentences = joined
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(INLINE_HEADER_PREFIX_PATTERN, '').trim())
    .filter((s) => s.length > 0 && !BOILERPLATE_SENTENCE_PATTERN.test(s));

  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const sentence of sentences) {
    const key = sentence.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(sentence);
    }
  }
  return deduped.join(' ');
}

function formatIstTime(iso: string | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return (
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date) + ' IST'
  );
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length > 0);
}

function formatMedicationEventParts(ev: MedicationEventRecord): {
  baseSentence: string | null;
  noteSentences: string[];
} {
  const outcomePhrase: Record<string, string> = {
    administered: 'was administered',
    refused: 'was refused',
    delayed: 'administration was delayed',
    not_given: 'was not given',
    missed: 'was missed',
  };
  const phrase = outcomePhrase[ev.status];
  if (!phrase) return { baseSentence: null, noteSentences: [] };

  const time = formatIstTime(ev.recordedAt ?? ev.scheduledAt);
  const timePart = time ? ` at ${time}` : '';
  const medLabel = stripPii(`${ev.medicationName} (${ev.doseLabel})`).trim();
  const baseSentence = `Scheduled ${medLabel} ${phrase}${timePart}.`;
  const cleanedNote = cleanObservationText(ev.note);
  const noteSentences = cleanedNote ? splitSentences(cleanedNote) : [];
  return { baseSentence, noteSentences };
}

/**
 * Deterministically converts a resident's structured MAR events and raw notes
 * into clean, de-identified, deduplicated operational prose before sending to the SLM.
 * Does not mutate or discard original observations stored separately.
 */
export function preprocessHandoverSource(source: ResidentShiftSource): string | null {
  const sentences: string[] = [];
  const seenSentences = new Set<string>();
  const seenEventIds = new Set<string>();

  const pushUniqueSentence = (rawSentence: string | null | undefined) => {
    if (!rawSentence) return;
    const normalized = rawSentence.replace(/\s+/g, ' ').trim();
    if (!normalized) return;
    const key = normalized.toLowerCase();
    if (!seenSentences.has(key)) {
      seenSentences.add(key);
      sentences.push(normalized);
    }
  };

  for (const ev of source.medicationEvents) {
    if (ev.id && seenEventIds.has(ev.id)) continue;
    if (ev.id) seenEventIds.add(ev.id);

    if (
      ev.status === 'administered' ||
      ev.status === 'refused' ||
      ev.status === 'delayed' ||
      ev.status === 'not_given' ||
      ev.status === 'missed'
    ) {
      const { baseSentence, noteSentences } = formatMedicationEventParts(ev);
      pushUniqueSentence(baseSentence);
      for (const s of noteSentences) {
        pushUniqueSentence(s);
      }
    }
  }

  if (source.observationNotes) {
    const cleaned = cleanObservationText(source.observationNotes);
    for (const s of splitSentences(cleaned)) {
      pushUniqueSentence(s);
    }
  }

  return sentences.length > 0 ? sentences.join(' ') : null;
}
