export interface AttentionTermRule {
  readonly key: string;
  readonly label: string;
  readonly pattern: RegExp;
}

/**
 * Plain-text keyword matchers for operational shift handover attention rows.
 * These are neutral text matches only — never severity ratings or clinical diagnoses.
 */
export const ATTENTION_TERM_RULES: readonly AttentionTermRule[] = [
  { key: 'falls', label: 'falls', pattern: /\b(fall|falls|fell|slipped|tripped)\b/i },
  { key: 'pain', label: 'pain', pattern: /\b(pain|painful|ache|aching|sore)\b/i },
  {
    key: 'fever',
    label: 'fever/temperature',
    pattern: /\b(fever|feverish|temperature|temp|pyrexia|chills)\b/i,
  },
  {
    key: 'breathing',
    label: 'breathing',
    pattern: /\b(breath|breathing|shortness of breath|dyspnea|wheez\w*|cough)\b/i,
  },
  {
    key: 'vomiting',
    label: 'vomiting/nausea',
    pattern: /\b(vomit\w*|nausea\w*|emesis|retching)\b/i,
  },
  { key: 'dizziness', label: 'dizziness', pattern: /\b(dizz\w*|vertigo|lightheaded\w*)\b/i },
  {
    key: 'confusion',
    label: 'confusion/agitation',
    pattern: /\b(confus\w*|agitat\w*|disorient\w*|restless\w*)\b/i,
  },
  { key: 'bleeding', label: 'bleeding', pattern: /\b(bleed\w*|blood|hemorrhag\w*|bruis\w*)\b/i },
  { key: 'refused', label: 'refused', pattern: /\b(refus\w*|declined|would not take)\b/i },
  {
    key: 'missed',
    label: 'missed/not given',
    pattern: /\b(miss\w*|not given|skipped|omitted|held)\b/i,
  },
  { key: 'allergy', label: 'allergy', pattern: /\b(allerg\w*|rash|hives|itch\w*)\b/i },
  {
    key: 'poor_intake',
    label: 'poor intake',
    pattern: /\b(poor intake|low intake|not eating|poor appetite|dehydrat\w*|refused food|refused water)\b/i,
  },
] as const;

export function findAttentionTerms(text: string): string[] {
  if (!text || !text.trim()) {
    return [];
  }
  const matched: string[] = [];
  for (const rule of ATTENTION_TERM_RULES) {
    if (rule.pattern.test(text)) {
      matched.push(rule.label);
    }
  }
  return matched;
}
