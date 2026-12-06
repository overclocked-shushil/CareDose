export const PRODUCT_SAFETY_BOUNDARIES = {
  /** CareDose never prescribes, diagnoses, or generates clinical decisions. */
  nonClinicalScope:
    'CareDose supports reminders, administration recordkeeping, inventory tracking, and operational alerts only.',
  prohibitedActions: [
    'prescribe_medication',
    'diagnose_condition',
    'recommend_dosage',
    'autonomous_clinical_decision',
    'infer_instruction_from_vitals_or_llm',
  ] as const,
  informationalNoticeDefault:
    'Informational summary only — not medical advice. Contact your care team for clinical questions.',
} as const;

export const SLM_SAFETY_BOUNDARIES = {
  purpose: 'Shorten staff-written observation notes only; never generate clinical advice.',
  modelId: 'Falconsai/medical_summarization',
  supportedLanguage: 'en',
  minWordsForSummarization: 30,
  maxInputChars: 8000,
  uiLabel: 'AI-generated summary',
  fallbackLabel: 'Original note (summary unavailable)',
} as const;

export const BANNED_ADVICE_PATTERN =
  /\b(should|recommend\w*|advis\w*|prescrib\w*|diagnos\w*|increase|decrease|stop taking|start taking|dose of|likely has|suffering from)\b/i;

export const NEGATION_WORDS_PATTERN =
  /\b(no|not|never|denied|refused|unable|without)\b/i;
